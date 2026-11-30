import axios from 'axios';

export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      | { message?: string; errors?: Array<{ message?: string }> }
      | undefined;
    if (data?.errors?.length) {
      return data.errors.map((item) => item.message).filter(Boolean).join(', ');
    }
    if (data?.message) return data.message;
    if (error.code === 'ERR_NETWORK') return 'Tidak dapat terhubung ke server. Periksa koneksi internet.';
    return error.message;
  }
  if (error instanceof Error) return error.message;
  return 'Terjadi kesalahan. Coba lagi.';
}
