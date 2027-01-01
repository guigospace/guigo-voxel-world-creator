# guigo-voxel-world-creator

Criador de mundos e estruturas voxel para Three.js, sobre o
[guigo-voxel-engine](https://github.com/guigospace/guigo-voxel-engine). Feito para acelerar jogos criados com IA: o mesmo
catálogo pode ser usado como **pacote** (no código do jogo), **servidor MCP** (a IA cria, edita e vê imagens do mundo),
**skill** (ensina a IA a usar os dois) e **editor visual** (para mexer com o mouse).

![Mundo gerado: cidade, castelo, vila, montanhas e pontos de interesse](previews/world.png)

São 257 geradores e 319 texturas. Tudo sai pronto para uso e continua editável.

| Área | O que tem |
|---|---|
| Mundo | 13 terrenos (colinas, deserto, cânion, arquipélago, vulcão, biomas variados...), rios, estradas, relevo editável |
| Natureza | árvores de 12 espécies, grama, flores, pedras, cristais, bosques e cavernas |
| Construções | casas, taverna, ferraria, igreja, moinhos, farol... vazias ou já mobiliadas |
| Interiores | móveis e cômodos montados automaticamente |
| Pontos de interesse | fazenda, mina, acampamentos, ruínas, cemitério, masmorra, torre de mago, naufrágio... |
| Fortalezas | muralhas, torres, portões e fortalezas completas em vários estilos |
| Cidades | vila, cidade, capital murada, quarteirão, praça e porto |
| Mapa-múndi | diorama com continentes, reinos, rotas e locais que viram mapas jogáveis |

| | |
|---|---|
| ![Cidade murada](previews/city.png) | ![Vila](previews/village.png) |
| ![Fortaleza](previews/fortress.png) | ![Porto](previews/harbor.png) |
| ![Taverna mobiliada](previews/tavern-interior.png) | ![Mapa-múndi em diorama](previews/world-map.png) |

## Usar com a IA (plugin do Claude Code)

O plugin traz a skill e o servidor MCP juntos. O servidor é um arquivo só (`bundle/cli.mjs`) e não precisa de `npm install`.
Na pasta do jogo:

```powershell
claude --plugin-dir caminho\para\guigo-voxel-world-creator
```

Para usar só o MCP, em qualquer cliente:

```json
{ "mcpServers": { "guigo-voxel-world": { "command": "node", "args": ["C:/caminho/guigo-voxel-world-creator/bundle/cli.mjs", "mcp"] } } }
```

Depois é só pedir, por exemplo: "crie uma ilha com uma vila de pescadores e um farol". Os mundos ficam em `worlds/`, na pasta
do jogo. Ferramentas: `guide`, `catalog`, `textures`, `create_world`, `list_worlds`, `inspect_world`, `edit_world`, `history`,
`preview`, `texture_from_png` e `export_world`.

## Editor visual

Abra `app/editor.html` com dois cliques (não precisa de servidor). Ele tem catálogo com miniaturas, geração de mundos, pincéis de
terreno, criação de texturas (por padrão ou imagem), edição de peças, desfazer e exportação em JSON, GLB e TypeScript.

## Usar no jogo

O pacote ainda não está no npm. Gere o arquivo na pasta deste projeto com `npm pack` e instale no jogo:

```powershell
npm install three@0.187 github:guigospace/guigo-voxel-engine#v0.4.1 caminho\para\guigo-voxel-world-creator\guigo-voxel-world-creator-0.1.0.tgz
```

```ts
import { generateWorld } from 'guigo-voxel-world-creator';
import { createWorldView } from 'guigo-voxel-world-creator/render';

const doc = generateWorld({ seed: 7, size: 256, terrain: 'hills', settlements: { village: 1 }, pois: 4 });
const view = createWorldView(doc);
scene.add(view.group);
// a cada quadro, com o tempo em segundos:
view.update(camera, tempo);
```

O que se mexe já vem animado (fogo, fumaça, bandeiras, moinhos, barcos, fontes) e as janelas são transparentes.
Para a personagem andar, entrar nas casas e passar entre as folhas, use `createCollisionWorld(resolveScene(doc).models)`.

### Cavernas nas montanhas

`generateWorld` escava cavernas nas encostas: uma boca entre rochas, galerias que serpenteiam, salões, ramificações sem saída, estalactites,
cogumelos ou cristais que iluminam e um lago. O tema segue o bioma (gelo na neve, lava no vulcão, arenito no deserto). Use `caves: 3` para pedir
uma quantidade e `caves: 0` para nenhuma; `terrain: 'mountains'` tem mais espaço. Para pôr uma à mão, use a peça `mountain-cave` ao pé de uma encosta.

### Clima, dia e noite

Céu com nuvens em blocos, sol, lua, estrelas, neblina e sete climas: `normal`, `sunny` (sol forte), `cloudy` (nublado), `rain` (chuva),
`storm` (tempestade, com raios e vento), `snow` (neve que cobre o chão e os telhados) e `sandstorm` (areia). Chuva e neve não entram
nas casas, e à noite os lampiões mais próximos iluminam de verdade.

```ts
import { createAtmosphere } from 'guigo-voxel-world-creator/render';

const ar = createAtmosphere(scene, { ...doc.weather, renderer, lamps: () => view.lights(), cover: (x, z) => alturaDoTelhadoOuChao(x, z) });
ar.setWeather('storm');   // muda aos poucos; { seconds: 0 } muda na hora
ar.setHour(21);           // ou ar.dayLength = 600: um dia a cada 10 minutos
// a cada quadro, antes de desenhar:
ar.update(dt, camera, jogador.position); view.setWind(ar.wind);
```

O mundo guarda o clima inicial em `weather`: `generateWorld({ weather: { kind: 'rain', hour: 18 } })`. No editor, use "Clima" e "Hora"
embaixo da vista.

### Mobília

Os edifícios das vilas, cidades, pontos de interesse e fortalezas já vêm mobiliados, cômodo por cômodo. O parâmetro `interiors`
escolhe: `all`, `public`, `none` ou `auto` (até 40 edifícios, os públicos primeiro). Uma casa colocada sozinha vem vazia; para ela, use
`furnished-building`.

### Mapa ao redor

Todo mundo gerado continua além da borda: o relevo segue com bosques, arbustos, pedras, grama, rios e mar até o horizonte. É só
cenário, sem colisão. Fica no documento, no campo `backdrop`:

```ts
generateWorld({ backdrop: { distance: 420, hills: 34, trees: 1, undergrowth: 1 } }); // false = o mapa acaba na borda
```

No editor, use a aba Terreno, "Mapa ao redor". No GLB ele só entra com `exportGLB(doc, { backdrop: true })`, porque é grande.

### Grama

`grass-field` é um campo de grama densa, baixa ou até o peito, que acompanha o relevo e deixa livres estradas, água e
construções. A vegetação gerada já inclui campos conforme o bioma; `nature: { meadows: 2 }` aumenta e `meadows: 0` tira.

Colisão, caminhos, cliques e mapa de campanha: [integração com jogos](skills/voxel-world-creator/references/game-integration.md).

## Exemplo: uma personagem passeando

![Mel perto da ponte](previews/walking-girl.jpg)

`examples/walking-girl.html` abre com dois cliques: a Mel, feita com o
[guigo-voxel-character-creator](https://github.com/guigospace/guigo-voxel-character-creator), passeia por um vale gerado com vila,
rio e pontes. O mouse gira a câmera (um clique prende o cursor, Esc solta). Teclas: W A S D anda, Shift corre, Espaço pula, C agacha (é assim que ela passa sob as grades), E acena e P liga o passeio automático. Os botões no alto (teclas 1 a 7) chamam cada clima, e N troca dia e noite. **Caverna** leva até a entrada de uma caverna, e `?terreno=montanhas&seed=4` no endereço abre uma serra. Na água funda ela nada.

O código está em [examples/walking-girl/src](examples/walking-girl/src) e pode servir de base para um jogo:

| Arquivo | O que faz |
|---|---|
| `world.ts` | gera o mundo |
| `girl.ts` | aparência (`LOOK`), animações e rosto |
| `player.ts` | andar, pular, subir degraus, nadar e não atravessar paredes (com o `CollisionWorld` do pacote) |
| `follow-camera.ts`, `input.ts`, `stroll.ts` | câmera, controles e passeio automático |
| `weather-bar.ts` | botões de clima e hora |

Depois de mudar algo: `npm run build` (só se mexeu no pacote) e `npm run build:example`.

## Conceito: Masmorra da Fenda

![Masmorra da Fenda](previews/rift-dungeon.jpg)

Masmorra de vários níveis feita a partir de uma arte de conceito. `examples/rift-dungeon.html` abre com dois cliques: os botões mostram
seis pontos de vista e **Explorar a pé** percorre o lugar. No catálogo ela é `rift-dungeon` (o preset `diorama` tira o teto e a parede da
frente, bom para o editor), e as peças servem em outros mundos: `bone-tower`, `bio-dome`, `reality-rift`, `giant-bones`,
`petrified-guardian` e `cave-explorer`. O código está em [src/concepts/rift-dungeon](src/concepts/rift-dungeon); `plan.ts` diz onde fica cada coisa.
Depois de mudar algo: `npm run build` e `npm run build:rift`.

Para rodar como jogo, a luz da fenda e das tochas é calculada uma vez e gravada em um mapa 3D (`LightVolume`), o cenário é dividido em blocos
de 16 m (`chunks`) e o brilho usa poucos passes ([post.ts](examples/rift-dungeon/src/post.ts)). Os dois primeiros servem para qualquer mundo:
veja [como usar em um jogo](skills/voxel-world-creator/references/game-integration.md).

## Conceito: Centro Histórico de Florianópolis

![Centro Histórico de Florianópolis](previews/floripa-centro.jpg)

Mercado Público, Praça XV de Novembro com a Figueira, Palácio Cruz e Sousa, Casa da Alfândega, Catedral e o cais, com a ponte Hercílio Luz ao
fundo. `examples/floripa-centro.html` abre com dois cliques: sete vistas, três horas do dia e **Explorar a pé**; `?seed=3` no endereço muda casas,
árvores e pessoas. O traçado das ruas vem do OpenStreetMap (© colaboradores do OpenStreetMap, ODbL). Licenças: o mar fica onde estava antes do
aterro, a ponte está em tamanho real mas mais perto e um pouco girada, e os quarteirões comuns têm sobrados no lugar dos prédios de hoje.

No catálogo: `floripa-centro` (a cidade) e `floripa-horizonte` (ponte e as duas margens), sobre o terreno `floripa-bay` de 440 x 400 m, e peças
soltas como `mercado-publico`, `palacio-cruz-e-sousa`, `figueira-centenaria`, `ponte-hercilio-luz` e `sobrado-floripa`. O código está em
[src/concepts/floripa-centro](src/concepts/floripa-centro); `plan.ts` diz onde fica cada coisa e `fachada.ts` desenha arcos, cunhais e balaústres.
Depois de mudar algo: `npm run build` e `npm run build:floripa`.

## Níveis de edição

1. Escolher outro modelo pronto ou mudar os parâmetros.
2. Somar, pintar ou escavar voxels em um objeto (`edits`).
3. Abrir um conjunto (cidade, fazenda) e mover ou trocar as peças (`expand`).
4. Separar um modelo do gerador e reescrever uma parte (`detach`).
5. Criar um modelo, uma textura ou um [gerador novo](skills/voxel-world-creator/references/new-generators.md).

Um mundo é um JSON pequeno (terreno e objetos com parâmetros). A mesma semente gera sempre o mesmo resultado.

## Limites conhecidos

- Construções grandes são detalhadas (uma casa de 14 x 12 m com 4 andares tem cerca de 120 mil triângulos). O nível de detalhe
  por distância alivia, mas muitas delas de perto pesam.
- Mundos grandes travam a tela por instantes ao carregar. Gerar e montar os dados de 640 m com 13 mil objetos levou 4,6 s, sem
  contar as malhas.
- Em terreno muito íngreme ou alagado as cidades ficam com menos casas. Cidades grandes pedem mapas de 600 m ou mais.
- Muralhas são ignoradas em cidades com menos de 88 m (70 m nas vilas).

## Desenvolvimento

`npm test` roda os testes, `npm run build:all` refaz tudo que é gerado (`dist`, `bundle`, catálogo da skill, editor e exemplo).
Estrutura em [docs/PLAN.md](docs/PLAN.md) e regras para novos geradores em [docs/AUTHORING.md](docs/AUTHORING.md).
