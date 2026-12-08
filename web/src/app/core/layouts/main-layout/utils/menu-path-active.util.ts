/**
 * Verifica se uma URL atual corresponde a um path de menu.
 *
 * Regras:
 * - Se menuPath for vazio (''), corresponde apenas à raiz '/' (Home).
 * - Se menuPath não for vazio, corresponde se a URL for exatamente '/{menuPath}'
 *   ou se começar com '/{menuPath}/' (rotas filhas).
 *
 * @param currentUrl URL atual (ex: router.url)
 * @param menuPath Path definido no MenuItem (ex: 'minha-mochila')
 */
export function isUrlActiveForMenuPath(currentUrl: string, menuPath: string): boolean {
  // Normaliza a URL removendo query params e fragments
  const urlWithoutParams = currentUrl.split(/[?#]/)[0];

  if (menuPath === '') {
    return urlWithoutParams === '/' || urlWithoutParams === '';
  }

  const normalizedMenuPath = menuPath.startsWith('/') ? menuPath : `/${menuPath}`;

  return (
    urlWithoutParams === normalizedMenuPath || urlWithoutParams.startsWith(`${normalizedMenuPath}/`)
  );
}
