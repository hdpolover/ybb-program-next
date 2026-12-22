import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getServerApiBaseUrl } from '@/lib/server/apiBaseUrl';
import { getCsrfGuardRejection } from '@/lib/server/bffSecurity';
import { resolveBrandDomainFromRequest } from '@/lib/server/envContext';
import { forwardedForHeader } from '@/lib/server/forwardedFor';
import {
  PAYMENT_PROOF_INCOMPLETE_MESSAGE,
  PAYMENT_PROOF_MAX_BODY_BYTES,
  PAYMENT_PROOF_MAX_FILE_BYTES,
  PAYMENT_PROOF_TOO_LARGE_MESSAGE,
  PAYMENT_PROOF_TYPE_MESSAGE,
  PAYMENT_PROOF_TYPES,
} from '@/lib/dashboard/paymentProofUpload';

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
    if (Number(request.headers.get('content-length')) > PAYMENT_PROOF_MAX_BODY_BYTES) {
      return NextResponse.json(
        { statusCode: 413, message: PAYMENT_PROOF_TOO_LARGE_MESSAGE, data: null },
        { status: 413 },
      );
    }

    const formData = await request.formData().catch(() => null);
    if (!formData) {
      return NextResponse.json(
        { statusCode: 400, message: PAYMENT_PROOF_INCOMPLETE_MESSAGE, data: null },
        { status: 400 },
      );
    }
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ statusCode: 400, message: 'No file provided', data: null }, { status: 400 });
    }

    if (!PAYMENT_PROOF_TYPES.includes(file.type)) {
      return NextResponse.json(
        { statusCode: 400, message: PAYMENT_PROOF_TYPE_MESSAGE, data: null },
        { status: 400 },
      );
    }

    if (file.size > PAYMENT_PROOF_MAX_FILE_BYTES) {
      return NextResponse.json(
        { statusCode: 413, message: PAYMENT_PROOF_TOO_LARGE_MESSAGE, data: null },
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
    uploadForm.append('file', fileBlob, file.name || `payment-proof-${Date.now()}`);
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
              file?: { id?: string; url?: string; name?: string };
            };
          };
        }
      | null;

    if (!uploadRes.ok) {
      return NextResponse.json(
        { statusCode: uploadRes.status, message: uploadJson?.message ?? 'Upload failed', data: null },
        { status: uploadRes.status },
      );
    }

    const outer = uploadJson?.data;
    const payload =
      outer?.data ??
      (outer as { url?: string; file?: { id?: string; url?: string; name?: string } } | undefined);
    const fileInfo = payload?.file;
    const fileId = fileInfo?.id ?? '';
    let fileUrl = payload?.url ?? fileInfo?.url ?? '';

    if (!fileUrl && fileId) {
      fileUrl = `/api/proxy/files/${fileId}/download`;
    }

    if (!fileId || !fileUrl) {
      return NextResponse.json(
        { statusCode: 500, message: 'Storage response is missing file metadata', data: null },
        { status: 500 },
      );
    }

    return NextResponse.json({
      statusCode: 201,
      message: 'Payment proof uploaded',
      data: {
        fileId,
        fileUrl,
        fileName: file.name,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { statusCode: 500, message: error instanceof Error ? error.message : 'Internal Server Error', data: null },
      { status: 500 },
    );
  }
}
