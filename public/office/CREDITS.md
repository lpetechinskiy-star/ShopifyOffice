# Источники ассетов офиса

Все файлы ниже распространяются по лицензии **CC0 1.0** (общественное
достояние): их можно использовать в коммерческих проектах без указания
авторства. Авторы перечислены из уважения к их работе.

## Вид из окна

| Файл | Источник | Автор |
|---|---|---|
| `city-sunset.jpg` | Poly Haven, HDRI «Joburg Central Sunset» — https://polyhaven.com/a/sunset_jhbcentral | Greg Zaal, Dimitrios Savva |

## PBR-текстуры (`tex/`, webp: цвет, нормали OpenGL, ARM = AO/шероховатость/металл)

| Файлы | Где в офисе | Источник | Автор |
|---|---|---|---|
| `parquet_*` (2K) | пол, паркет «ёлочкой» | Poly Haven «Herringbone Parquet» — https://polyhaven.com/a/herringbone_parquet | Jenelle van Heerden, Sergej Majboroda |
| `walnut_*` (1K) | столы, шкафы, консоль | Poly Haven «Black Walnut Veneer 02» — https://polyhaven.com/a/black_walnut_veneer_02 | Jenelle van Heerden |
| `marble_*` (1K) | столешница консоли, журнальный столик | ambientCG «Marble014» — https://ambientcg.com/a/Marble014 | ambientCG (Lennart Demes) |
| `wall-slats_*` (1K) | деревянные рейки на стенах | ambientCG «WoodSiding008» — https://ambientcg.com/a/WoodSiding008 | ambientCG (Lennart Demes) |
| `wool_*` (1K) | обивка дивана | ambientCG «Fabric031» — https://ambientcg.com/a/Fabric031 | ambientCG (Lennart Demes) |
| `carpet_*` (1K) | ковёр в лаунже | ambientCG «Carpet016» — https://ambientcg.com/a/Carpet016 | ambientCG (Lennart Demes) |

## 3D-модели (`models/`, GLB, сжатие Meshopt, текстуры webp 512–1024 px)

| Файл | Модель Poly Haven | Автор |
|---|---|---|
| `lounge-chair.glb` | Mid Century Lounge Chair — https://polyhaven.com/a/mid_century_lounge_chair | Kuutti Siitonen |
| `plant-tall.glb` | Potted Plant 01 — https://polyhaven.com/a/potted_plant_01 | Rico Cilliers |
| `plant-leafy.glb` | Potted Plant 02 — https://polyhaven.com/a/potted_plant_02 | Rico Cilliers |
| `succulent.glb` | Potted Plant 04 — https://polyhaven.com/a/potted_plant_04 | James Ray Cock |
| `vase-bottle.glb` | Ceramic Vase 01 — https://polyhaven.com/a/ceramic_vase_01 | James Ray Cock |
| `vase-urn.glb` | Ceramic Vase 02 — https://polyhaven.com/a/ceramic_vase_02 | James Ray Cock |
| `vase-jug.glb` | Ceramic Vase 04 — https://polyhaven.com/a/ceramic_vase_04 | James Ray Cock |
| `books.glb` | Book Encyclopedia Set 01 — https://polyhaven.com/a/book_encyclopedia_set_01 | John Malcolm |
| `side-table.glb` | Side Table 01 — https://polyhaven.com/a/side_table_01 | James Ray Cock |

Конвертация: `gltf-transform optimize <model>.gltf <name>.glb --compress meshopt
--texture-compress webp --texture-size 1024` (512 для мелких предметов).
Высокополигональные растения и книги дополнительно упрощены
(`gltf-transform simplify --ratio 0.25 --error 0.002`, затем `meshopt`):
plant-tall 176k → 44k треугольников, plant-leafy 70k → 41k, books 67k → 30k.
