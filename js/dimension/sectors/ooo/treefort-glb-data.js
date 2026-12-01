// GERADO por tools/otimizar-cenario-glb.mjs — não editar à mão.
// Dados estáticos do Fort da Árvore em GLB: geometria já em coordenadas de
// jogo (escala 34×, âncora -24,-3, gramado conformado ao terreno).
// A colisão da rampa (células-degrau) e do tronco entra no grid em tempo de
// import; o carregamento visual é assíncrono (treefort-glb.js).
export const TREEFORT_GLB = {
  replaceCore: true,
  url: "assets/models/cenario-otimizado.glb",
  scale: 34,
  anchor: [-24, -3],
  trunk: { x: -23.42, z: -3.00, w: 12.66, d: 12.66, top: 34.20 },
  rampCells: [-18.70,11.40,0.00,-20.90,10.99,-2.20,-20.90,10.99,-1.10,-20.90,11.30,-3.30,-22.00,11.42,-3.30,-22.00,11.43,-2.20,-23.10,11.38,-2.20,-22.00,10.93,-1.10,-20.90,11.03,0.00,-22.00,10.58,0.00,-23.10,11.27,-1.10,-24.20,10.14,1.10,-20.90,6.31,3.30,-12.10,13.38,3.30,-15.40,9.33,-1.10,-16.50,7.75,-4.40,-19.80,10.72,-3.30,-19.80,10.95,-4.40,-20.90,11.06,-4.40,-9.90,19.66,2.20,-8.80,20.44,1.10,-31.90,6.74,-1.10,-31.90,11.27,-3.30,-28.60,10.75,-3.30,-27.50,10.54,-2.20,-27.50,10.72,-3.30,-29.70,10.89,-3.30,-30.80,11.03,-3.30,-28.60,10.76,-4.40,-29.70,10.90,-4.40,-36.30,35.41,-6.60,-39.60,10.54,17.60,-40.70,9.53,16.50,-38.50,9.53,20.90,-38.50,10.71,18.70,-37.40,10.71,18.70,-35.20,9.53,18.70,-37.40,10.71,17.60,-37.40,10.54,16.50,-38.50,10.54,16.50,-14.30,28.87,-2.20,-12.10,28.54,-2.20,-12.10,29.87,-3.30,-13.20,28.70,-2.20,-13.20,30.02,-3.30,-26.40,11.79,-1.10,-26.40,10.72,0.00,-29.70,13.28,3.30,-28.60,11.58,2.20,-23.10,12.81,-5.50,-24.20,12.07,-7.70,-22.00,11.59,-6.60,-26.40,13.11,-4.40,-28.60,12.23,-7.70],
  rampCellSize: 1.1,
  rampHoles: [-38.50,10.70,17.60,-36.30,10.70,17.60,-30.80,11.05,-4.40,-30.80,11.05,-2.20,-28.60,10.75,-2.20,-27.50,10.75,-4.40,-23.10,10.95,0.00,-22.00,11.40,-4.40,-19.80,11.00,-2.20,-19.80,11.05,-1.10],
  rampBase: { x: -28.60, y: 10.76, z: -4.40 },
  rampTop: { x: -13.20, y: 30.02, z: -3.30 },
  spawn: { x: -37.29, z: -6.75, yaw: 1.3067 },
  // Direção tronco→pé da rampa (normalizada) e yaw da porta do tronco:
  // a escadaria de acesso e a folha da porta se alinham por estes valores.
  away: [-0.9653, -0.2610],
  entrances: {
    tronco: { x: -30.60, y: 6.32, z: -4.94, face: -1.8349 },
    cabana: { x: -43.99, y: 6.32, z: 3.56 },
  },
  // Corpos de estruturas de chão (landmarks.js): máquina/caldeira a sudeste
  // (bucket tex43) e galpão a oeste (prim "shed" da entrada cabana) —
  // colisão de parede para o operador não atravessar. Larguras com folga
  // de 0,4 m; topo = groundAt do centro.
  machineBody: {
    x: -4.72,
    z: -16.58,
    w: 10.15,
    d: 12.84,
    top: 12.52,
  },
  shedBody: {
    x: -31.36,
    z: 5.32,
    w: 12.04,
    d: 11.45,
    top: 11.71,
  },
  // Lagoa do fort: espelho d'água nativo (shader do oceano) substitui o
  // plano azul do export. O export NÃO tem buraco na base — o disco azul
  // cobre o gramado — então a lâmina nativa fica 5 cm ACIMA do gramado
  // (espelho raso; o fundo visível é a própria grama do disco).
  lagoon: {
    x: -7.31,
    z: 9.69,
    rx: 9.43,
    rz: 7.60,
    waterY: 6.34,
  },
  meta: {"scale":34,"anchor":[-24,-3],"heightM":54.4,"canopyM":39.1,"trunkM":12.7,"tris":72472,"drawCalls":27,"bytes":4021612,"cells":54},
};
