/**
 * Mascara de exibicao para telefone E.164 (ex.: +5511987654321 -> +55 (11) 98765-4321).
 * Somente exibicao; valores fora do padrao BR sao devolvidos sem alteracao.
 */
export function formatPhone(e164: string | null | undefined): string {
  if (!e164) return '';
  const digits = e164.replace(/\D/g, '');
  const m = /^55(\d{2})(9?\d{4})(\d{4})$/.exec(digits);
  return m ? `+55 (${m[1]}) ${m[2]}-${m[3]}` : e164;
}
