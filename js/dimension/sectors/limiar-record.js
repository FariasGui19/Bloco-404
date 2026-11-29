export function limiarRecord(progress, wayfinding, c) {
  const goal = wayfinding.objective(c),
    stable = !!progress.flags?.dimensionalAnchorStabilized;
  return {
    id: "limiar",
    title: "Trilha do Limiar",
    source: "BALIZA LOCAL",
    complete: stable,
    description:
      "Acenda os quatro pilares com E e estabilize o núcleo no cume.",
    hint: stable
      ? "Âncora estável · explore o setor"
      : `${goal.label} · ${Math.round(goal.distance)} m`,
    lines: [
      `Pilares acesos · ${wayfinding.progress.lit}/${wayfinding.progress.total}`,
      `Núcleo · ${stable ? "estável" : "aguardando sintonia"}`,
    ],
  };
}
