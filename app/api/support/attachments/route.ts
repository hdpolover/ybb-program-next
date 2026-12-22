import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getServerApiBaseUrl } from '@/lib/server/apiBaseUrl';
import { getCsrfGuardRejection } from '@/lib/server/bffSecurity';
import { resolveBrandDomainFromRequest } from '@/lib/server/envContext';
import { forwardedForHeader } from '@/lib/server/forwardedFor';
import {
  SUPPORT_ATTACHMENT_CONNECTION_MESSAGE,
  SUPPORT_ATTACHMENT_FAILED_MESSAGE,
  SUPPORT_ATTACHMENT_MAX_BODY_BYTES,
  SUPPORT_ATTACHMENT_MAX_FILE_BYTES,
  SUPPORT_ATTACHMENT_TOO_LARGE_MESSAGE,
  SUPPORT_ATTACHMENT_TYPE_MESSAGE,
  SUPPORT_ATTACHMENT_TYPES,
} from '@/lib/dashboard/supportAttachmentUpload';

export const dynamic = 'force-dynamic';

type MeResponse = {
  data?: {
    userId?: string;
    brandId?: string;
    participantId?: string;
  };
};

export async function POST(request: Request) {
  try {
    const csrfRejection = getCsrfGuardRejection(request);
    if (csrfRejection) return csrfRejection;

    const cookieStore = await cookies();
    const accessToken = cookieStore.get('accessToken')?.value;
    if (!accessToken) {
      return NextResponse.json({ statusCode: 401, message: 'Unauthorized', data: null }, { status: 401 });
    }

    // Next truncates bodies past proxyClientMaxBodySize, which makes formData()
    // throw, so refuse an oversized upload from its header first.
    if (Number(request.headers.get('content-length')) > SUPPORT_ATTACHMENT_MAX_BODY_BYTES) {
      return NextResponse.json(
        { statusCode: 413, message: SUPPORT_ATTACHMENT_TOO_LARGE_MESSAGE, data: null },
        { status: 413 },
      );
    }

    const formData = await request.formData().catch(() => null);
    if (!formData) {
      return NextResponse.json(
        { statusCode: 400, message: SUPPORT_ATTACHMENT_CONNECTION_MESSAGE, data: null },
        { status: 400 },
      );
    }
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ statusCode: 400, message: 'No file provided', data: null }, { status: 400 });
    }

    if (!SUPPORT_ATTACHMENT_TYPES.includes(file.type)) {
      return NextResponse.json(
        { statusCode: 400, message: SUPPORT_ATTACHMENT_TYPE_MESSAGE, data: null },
        { status: 400 },
      );
    }

    if (file.size > SUPPORT_ATTACHMENT_MAX_FILE_BYTES) {
      return NextResponse.json(
        { statusCode: 413, message: SUPPORT_ATTACHMENT_TOO_LARGE_MESSAGE, data: null },
        { status: 413 },
      );
    }

    const brandDomain = resolveBrandDomainFromRequest(request);
    const base = getServerApiBaseUrl();

    const meRes = await fetch(new URL('/v1/auth/me', base).toString(), {
      headers: {
        ...forwardedForHeader(request),
        Authorization: `Bearer ${accessToken}`,
        'x-brand-domain': brandDomain,
      },
      cache: 'no-store',
    });
    // An API outage must not read as a 401, which tells the participant to log in again.
    if (!meRes.ok && meRes.status !== 401) {
      return NextResponse.json(
        { statusCode: 502, message: SUPPORT_ATTACHMENT_FAILED_MESSAGE, data: null },
        { status: 502 },
      );
    }
    const meJson = (await meRes.json().catch(() => null)) as MeResponse | null;
    const meData = meJson?.data;
    const userId = meData?.userId;
    const brandId = meData?.brandId || process.env.YBB_BRAND_ID;
    const participantId = meData?.participantId;

    if (!userId || !brandId) {
      return NextResponse.json(
        { statusCode: 401, message: 'Cannot resolve upload identity', data: null },
        { status: 401 },
      );
    }

    const fileBytes = await file.arrayBuffer();
    const fileBlob = new Blob([fileBytes], { type: file.type });

    const uploadForm = new FormData();
    uploadForm.append('file', fileBlob, file.name || `attachment-${Date.now()}.png`);
    uploadForm.append('user_id', userId);
    uploadForm.append('brand_id', brandId);
    uploadForm.append('bucket', 'documents');
    if (participantId) uploadForm.append('participant_id', participantId);

    const uploadRes = await fetch(new URL('/v1/files/upload', base).toString(), {
      method: 'POST',
      headers: {
        ...forwardedForHeader(request),
        Authorization: `Bearer ${accessToken}`,
        'x-brand-domain': brandDomain,
      },
      body: uploadForm,
    });
    const uploadJson = (await uploadRes.json().catch(() => null)) as
      | {
          message?: string;
          data?: {
            data?: {
              url?: string;
              file?: { id?: string; url?: string; name?: string; mimetype?: string; size?: number };
            };
          };
        }
      | null;

    if (!uploadRes.ok) {
      return NextResponse.json(
        { statusCode: uploadRes.status, message: uploadJson?.message ?? SUPPORT_ATTACHMENT_FAILED_MESSAGE, data: null },
        { status: uploadRes.status },
      );
    }

    const outer = uploadJson?.data;
    const payload = outer?.data ?? (outer as { url?: string; file?: { id?: string; url?: string; name?: string; mimetype?: string } } | undefined);
    const fileInfo = payload?.file;
    const fileId = fileInfo?.id ?? '';
    const fileUrl = payload?.url ?? fileInfo?.url ?? '';

    if (!fileId || !fileUrl) {
      return NextResponse.json(
        { statusCode: 500, message: SUPPORT_ATTACHMENT_FAILED_MESSAGE, data: null },
        { status: 500 },
      );
    }

    return NextResponse.json({
      statusCode: 201,
      message: 'Attachment uploaded',
      data: {
        fileId,
        fileName: file.name,
        fileUrl,
        mimeType: file.type,
        uploadedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('Support attachment upload failed:', error);
    return NextResponse.json(
      { statusCode: 500, message: SUPPORT_ATTACHMENT_FAILED_MESSAGE, data: null },
      { status: 500 },
    );
  }
}
