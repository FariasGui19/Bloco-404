// O número de linhas não distingue duas coreografias 8×8. Dar a cada nova
// tinta a própria chave HTTP impede reaproveitar células de uma versão antiga.
export function atlasURL(path, relativeTo, stamp) {
  const url = new URL(path, relativeTo);
  if (stamp) url.searchParams.set("arte", stamp);
  return url.href;
}
