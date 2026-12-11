# Источники ассетов офиса

Текстуры и модели декора распространяются по лицензии **CC0 1.0**
(общественное достояние): их можно использовать в коммерческих проектах без
указания авторства. Авторы перечислены из уважения к их работе. Фото города
за окном — по лицензии **Unsplash** (https://unsplash.com/license): бесплатно,
в том числе в коммерческих проектах, указывать автора не обязательно, но мы
указываем; продавать само фото без изменений и собирать из фото Unsplash
конкурирующий фотосервис нельзя. Люди — по
лицензии **MIT** (Microsoft Rocketbox), её текст лежит в
`people/LICENSE-Rocketbox.md` и должен оставаться рядом с моделями.

## Вид из окна

| Файл | Источник | Автор |
|---|---|---|
| `dubai.jpg` (4000 px), `dubai-2k.jpg` (2000 px, для слабых устройств), `dubai-lights.webp` (маска горящих окон) | Unsplash, «Burj Khalifa skyline in Dubai» — https://unsplash.com/photos/j-nRfGUHswQ, лицензия Unsplash | Ahmed Aldaie (https://unsplash.com/@ahmedaldaie) |

Оригинал (4000 × 5998) переведён в цилиндрическую проекцию и кадрирован
скриптом `scripts/bake-city-view.mjs`: Бурдж-Халифа целиком, правее середины окна,
горизонт низко, на уровне голов сидящих людей. Маска горящих окон посчитана
по яркости самого фото.

## PBR-текстуры (`tex/`, webp: цвет, нормали OpenGL, ARM = AO/шероховатость/металл)

| Файлы | Где в офисе | Источник | Автор |
|---|---|---|---|
| `parquet_*` (2K) | пол, паркет «ёлочкой» | Poly Haven «Herringbone Parquet» — https://polyhaven.com/a/herringbone_parquet | Jenelle van Heerden, Sergej Majboroda |
| `walnut_*` (1K) | шкафы, консоль | Poly Haven «Black Walnut Veneer 02» — https://polyhaven.com/a/black_walnut_veneer_02 | Jenelle van Heerden |
| `marble_*` (1K) | столешница консоли, журнальный столик | ambientCG «Marble014» — https://ambientcg.com/a/Marble014 | ambientCG (Lennart Demes) |
| `travertine_*` (1K) | светлый травертин на задней и правой стенах, плиты ≈1,4 × 2,1 м | ambientCG «Travertine009» — https://ambientcg.com/a/Travertine009 | ambientCG (Lennart Demes) |
| `wool_*` (1K) | обивка дивана | ambientCG «Fabric031» — https://ambientcg.com/a/Fabric031 | ambientCG (Lennart Demes) |
| `carpet_*` (цвет 2K, рельеф 1K) | ковёр в лаунже | ambientCG «Carpet016» — https://ambientcg.com/a/Carpet016 | ambientCG (Lennart Demes) |
| `desk_*` (цвет 2K, рельеф 1K) | столешницы рабочих столов | ambientCG «Wood051» — https://ambientcg.com/a/Wood051 | ambientCG (Lennart Demes) |
| `leather_*` (нормали и шероховатость 512 px, цвет задаётся в коде) | кожа кресел | ambientCG «Leather037» — https://ambientcg.com/a/Leather037 | ambientCG (Lennart Demes) |

## Окружение для отражений (`env/`)

| Файл | Источник | Автор |
|---|---|---|
| `interior-512.hdr` | Poly Haven «Cayley Interior» — https://polyhaven.com/a/cayley_interior, CC0 | Greg Zaal |

Из 1K-версии: уменьшено до 512 × 256, яркость × 0,3, пики обрезаны на 12,
записано несжатым RGBE (`hdr_half.py`). Используется только для отражений
(металл, стекло, глянец), не как фон и не как источник основного света.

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
| `wall-sconce.glb` | Industrial Wall Sconce — https://polyhaven.com/a/industrial_wall_sconce | Ulan Cabanilla |

Конвертация: `gltf-transform optimize <model>.gltf <name>.glb --compress meshopt
--texture-compress webp --texture-size 1024` (512 для мелких предметов).
Высокополигональные растения и книги дополнительно упрощены
(`gltf-transform simplify --ratio 0.25 --error 0.002`, затем `meshopt`):
plant-tall 176k → 44k треугольников, plant-leafy 70k → 41k, books 67k → 30k.
У бра лампочке добавлено тёплое свечение (`KHR_materials_emissive_strength`).
Подвесы-шары, встроенные споты и торшер-тренога сделаны в коде (`fixtures.tsx`).

## Люди (`people/`, GLB, Meshopt, текстуры webp 1024 px)

Microsoft Rocketbox Avatar Library — https://github.com/microsoft/Microsoft-Rocketbox,
лицензия MIT, © 2020 Microsoft (`people/LICENSE-Rocketbox.md`). Взяты версии
`_facial` (с костями век и глаз для моргания и взгляда).

| Файл | Агент | Аватар Rocketbox |
|---|---|---|
| `mira.glb` | Mira, поиск товаров | Professions/Business_Female_03 |
| `theo.glb` | Theo, анализ рынка | Adults/Male_Adult_08 |
| `kai.glb` | Kai, поставщики | Adults/Male_Adult_20 |
| `luna.glb` | Luna, реклама | Adults/Female_Adult_11 |
| `felix.glb` | Felix, прибыль | Professions/Business_Male_04 |
| `nora.glb` | Nora, магазин | Adults/Female_Adult_14 |

`anim-f.glb`, `anim-m.glb` — клипы motion capture Rocketbox
(`Assets/Animations/all_animations_max_motextr_static`, префиксы `f_` и `m_`):
sit_table_breathe_01, sit_table_idle_neutral_01, sit_table_gestic_thoughtful,
sit_table_idle_look_around, sit_table_idle_relaxed_01, sit_table_idle_waiting_01,
sit_table_idle_touch_face, sit_table_idle_yawn, sit_table_gestic_shrug_01,
sit_chair_idle_relaxed_01, drink_drinking, gestic_talk_neutral_01,
gestic_talk_relaxed_01, idle_stretch_arms_01.
Сборка: `scripts/build-people.mjs` (FBX2glTF → gltf-transform).
