# Deadpool surface correction

Source: `public/models/collection/deadpool.glb` (original preserved).

Analysis confirmed 30 sets of byte-identical geometry/vertex-paint/morph data and identical world transforms/active morph weights: 66 redundant visible leaf-mesh instances. Retain one copy of each distinct surface. Shared geometry with different transforms, distinct armor layers, white eyes and all original material colors remain visible.

No materials have emissive output. All 52 source geometries omit normals; existing Nomad smooth/morph normal generation is retained. Exact coincident surfaces are a source depth-competition defect; changing colors or near/far alone does not repair it. The effect on the reported cyan-white pixels still requires manual visual verification.

Runtime correction is Deadpool-only and rechecks transform, complete attributes/index/morph data and material/paint before suppressing a duplicate. No GLB data is written.

| Retained node (mesh index / name) | Redundant node(s) suppressed if runtime validation passes |
|---|---|
| 1 (mesh 0 / Box) | 56 (mesh 31 / Box) |
| 2 (mesh 1 / Cylinder) | 58 (mesh 33 / Cylinder 1) |
| 4 (mesh 3 / Lathe) | 59 (mesh 34 / Lathe 1) |
| 10 (mesh 5 / Cylinder) | 98 (mesh 5 / Cylinder) |
| 12 (mesh 6 / Cylinder 4) | 104 (mesh 6 / Cylinder 4) |
| 16 (mesh 9 / Box) | 66 (mesh 38 / Box) |
| 17 (mesh 10 / Box 1) | 67 (mesh 39 / Box 1) |
| 20 (mesh 12 / Box 2) | 68 (mesh 40 / Box 2) |
| 21 (mesh 13 / Box 3) | 69 (mesh 41 / Box 3) |
| 33 (mesh 18 / Cylinder) | 73 (mesh 42 / Cylinder) |
| 39 (mesh 21 / Cylinder) | 75 (mesh 43 / Cylinder) |
| 44 (mesh 24 / Mesh) | 79 (mesh 45 / Mesh) |
| 48 (mesh 25 / Mesh 3) | 83 (mesh 46 / Mesh 3), 121 (mesh 25 / Mesh 3), 122 (mesh 25 / Mesh 3), 124 (mesh 25 / Mesh 3), 154 (mesh 46 / Mesh 3), 155 (mesh 46 / Mesh 3), 157 (mesh 46 / Mesh 3) |
| 49 (mesh 26 / Mesh 4) | 84 (mesh 47 / Mesh 4), 128 (mesh 26 / Mesh 4), 129 (mesh 26 / Mesh 4), 131 (mesh 26 / Mesh 4), 161 (mesh 47 / Mesh 4), 162 (mesh 47 / Mesh 4), 164 (mesh 47 / Mesh 4) |
| 50 (mesh 27 / Cylinder split 1) | 85 (mesh 48 / Cylinder split 1), 135 (mesh 27 / Cylinder split 1), 136 (mesh 27 / Cylinder split 1), 138 (mesh 27 / Cylinder split 1), 168 (mesh 48 / Cylinder split 1), 169 (mesh 48 / Cylinder split 1), 171 (mesh 48 / Cylinder split 1) |
| 53 (mesh 29 / Cylinder) | 87 (mesh 49 / Cylinder) |
| 94 (mesh 0 / Box) | 142 (mesh 31 / Box) |
| 100 (mesh 5 / Cylinder) | 102 (mesh 5 / Cylinder) |
| 106 (mesh 6 / Cylinder 4) | 108 (mesh 6 / Cylinder 4) |
| 109 (mesh 9 / Box) | 145 (mesh 38 / Box) |
| 110 (mesh 10 / Box 1) | 146 (mesh 39 / Box 1) |
| 112 (mesh 12 / Box 2) | 147 (mesh 40 / Box 2) |
| 113 (mesh 13 / Box 3) | 148 (mesh 41 / Box 3) |
| 116 (mesh 18 / Cylinder) | 149 (mesh 42 / Cylinder) |
| 117 (mesh 21 / Cylinder) | 150 (mesh 43 / Cylinder) |
| 119 (mesh 24 / Mesh) | 152 (mesh 45 / Mesh) |
| 120 (mesh 25 / Mesh 3) | 123 (mesh 25 / Mesh 3), 125 (mesh 25 / Mesh 3), 126 (mesh 25 / Mesh 3), 153 (mesh 46 / Mesh 3), 156 (mesh 46 / Mesh 3), 158 (mesh 46 / Mesh 3), 159 (mesh 46 / Mesh 3) |
| 127 (mesh 26 / Mesh 4) | 130 (mesh 26 / Mesh 4), 132 (mesh 26 / Mesh 4), 133 (mesh 26 / Mesh 4), 160 (mesh 47 / Mesh 4), 163 (mesh 47 / Mesh 4), 165 (mesh 47 / Mesh 4), 166 (mesh 47 / Mesh 4) |
| 134 (mesh 27 / Cylinder split 1) | 137 (mesh 27 / Cylinder split 1), 139 (mesh 27 / Cylinder split 1), 140 (mesh 27 / Cylinder split 1), 167 (mesh 48 / Cylinder split 1), 170 (mesh 48 / Cylinder split 1), 172 (mesh 48 / Cylinder split 1), 173 (mesh 48 / Cylinder split 1) |
| 141 (mesh 29 / Cylinder) | 174 (mesh 49 / Cylinder) |
