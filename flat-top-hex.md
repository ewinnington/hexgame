# Flat‑Top Hex Math Reference

This document collects the core formulas and methods for working with flat‑top hexagonal grids, including display coordinates, click/selection (pixel → hex), grid → pixel, rotations, neighbors, and common utilities. It uses the standard axial/cube coordinate systems from Red Blob Games as reference and shows offset conversions for both odd‑q (column‑offset) and odd‑r (row‑offset) layouts.

The current codebase uses a flat‑top grid with an odd‑q vertical (column‑offset) layout. Where relevant, alternate odd‑r formulas are also included for completeness.


## 1) Geometry and Notation

- Hex orientation: flat‑top (flat sides on top/bottom)
- Size `size`: distance from center to a corner (radius)
- Width `W = 2*size`, Height `H = sqrt(3)*size`
- Center‑to‑center spacing:
  - Horizontal: `dx = 3/2 * size`
  - Vertical: `dy = sqrt(3) * size`

Angles for corner generation (flat‑top): corner i has angle `θ_i = 60° * i` for i = 0..5.


## 2) Coordinate Systems

### Axial and Cube

- Axial: `(q, r)`
- Cube: `(x, y, z)` with constraint `x + y + z = 0`
- Axial → Cube: `x = q`, `z = r`, `y = -x - z = -q - r`
- Cube → Axial: `q = x`, `r = z`

Distance (hex steps) between A and B using cube:

```
dist(A, B) = (|x1 - x2| + |y1 - y2| + |z1 - z2|) / 2
```

Axial neighbor directions (index 0..5 used below):

```
dirs = [
  ( 0, -1),  // 0: North
  (+1, -1),  // 1: North‑East
  (+1,  0),  // 2: South‑East
  ( 0, +1),  // 3: South
  (-1, +1),  // 4: South‑West
  (-1,  0)   // 5: North‑West
]
```


### Offset Layouts (odd‑q and odd‑r)

Offset coordinates are integer grid indices (columns/rows) that match how arrays and “staggered” rows/columns are drawn. Two common flat‑top layouts:

1) Odd‑q (vertical layout; columns are offset). This is the layout used in the code.
   - Offset: `(col, row)`
   - Axial ↔ Offset:
     - `q = col`
     - `r = row - floor(col / 2)`
     - `col = q`
     - `row = r + floor(q / 2)`

2) Odd‑r (horizontal layout; rows are offset). Useful for reference.
   - Offset: `(x, y)`
   - Axial ↔ Offset:
     - `q = x - floor(y / 2)`
     - `r = y`
     - `x = q + floor(r / 2)`
     - `y = r`

Pick one layout and use it consistently for conversions and drawing. The rest of this document uses axial `(q, r)` for math and highlights odd‑q where offset is involved.


## 3) Axial ↔ Pixel (Flat‑Top)

Axial to pixel (world) for flat‑top orientation:

```
px = size * (3/2) * q
py = size * sqrt(3) * (r + q/2)
```

Pixel to axial (fractional), invert the above:

```
qf = (2/3) * (px / size)
rf = (py / (sqrt(3)*size)) - (qf/2)
```

Round to nearest hex (cube rounding):

```
// given qf, rf
xf = qf; zf = rf; yf = -xf - zf
rx = round(xf); ry = round(yf); rz = round(zf)
dx = abs(rx - xf); dy = abs(ry - yf); dz = abs(rz - zf)
if (dx > dy && dx > dz) rx = -ry - rz
else if (dy > dz)      ry = -rx - rz
else                   rz = -rx - ry
// result axial: (q = rx, r = rz)
```

Screen/canvas transforms with pan and zoom (optional):

```
// world (px,py) → screen (sx,sy)
sx = (px * zoom) + offsetX
sy = (py * zoom) + offsetY

// screen → world
px = (sx - offsetX) / zoom
py = (sy - offsetY) / zoom
```


## 4) Offset ↔ Pixel

When drawing directly from odd‑q offset `(col,row)` without going through axial:

- `W = 2*size`, `H = sqrt(3)*size`, horizontal step `horiz = 0.75*W = 1.5*size`

Center of a cell `(col,row)`:

```
cx = col * horiz + W/2
cy = row * H + H/2 + (col % 2) * (H/2)
```

The odd‑r counterpart (for reference):

```
cx = x * W + W/2 + (y % 2) * (W/2)
cy = y * (H * 0.75) + H/2
```

Note: The axial formulas in Section 3 are typically simpler to maintain; use offset ↔ axial to bridge when needed.


## 5) Click/Selection: Pixel → Hex

To map a click (screen space) to a hex cell:

1) Convert screen → world (undo pan/zoom) if applicable.
2) Choose a reference origin for `(q=0,r=0)`. Commonly align it with the pixel center of the offset cell `(0,0)`.
3) Translate the click by subtracting that origin.
4) Apply pixel → axial fractional formulas, then cube‑round to nearest axial `(q,r)`.
5) Convert axial → offset (odd‑q in this project) and bounds‑check.

Example (world origin at the center of offset (0,0)):

```
// origin = pixel center of offset (0,0)
px' = sx_world - origin.x
py' = sy_world - origin.y
qf = (2/3) * (px' / size)
rf = (py' / (sqrt(3)*size)) - (qf/2)
(q,r) = cubeRound(qf, rf)
(col,row) = axialToOffset_oddq(q,r)
```


## 6) Hex Corners and Faces (for rendering)

Given a center `(cx, cy)` and radius `size`, the 6 corners (flat‑top) are:

```
corner(i):
  angle = 60° * i  (i = 0..5)
  x = cx + size * cos(angle)
  y = cy + size * sin(angle)
```

Face centers (useful for drawing a facing marker) can be taken as the midpoint between a cell’s center and its neighbor’s center in a given direction index `d`:

```
faceCenter = center + 0.5 * (neighborCenter(d) - center)
```


## 7) Rotations

### Facing (direction) rotation

Use indices 0..5 for the 6 directions (see dirs above). Rotate by adding modulo 6:

```
newFacing = (oldFacing + delta + 6) % 6
// delta = +1 for 60° CCW, −1 for 60° CW (or vice‑versa, as defined)
```

### Rotating coordinates by 60° steps

Using cube coordinates `(x,y,z)`:

```
// 60° clockwise
rotCW(x,y,z)  = ( -y, -z, -x )

// 60° counter‑clockwise
rotCCW(x,y,z) = ( -z, -x, -y )
```

Rotate around a pivot hex `P` by translating to origin, rotating, then translating back:

```
X' = rotate( X - P ) + P
```


## 8) Common Utilities

- Neighbor of `(q,r)` in direction `d`: `(q + dirs[d].q, r + dirs[d].r)`
- Distance: cube distance (see Section 2)
- Rings around `(q,r)` at radius `k`: walk `k` steps to a start direction, then traverse the 6 sides collecting cells
- Lines: interpolate between start/end in cube space and round at each step

Cube interpolation for lines:

```
lerp(a, b, t) = a + (b - a) * t

cubeLerp(A,B,t):
  return ( lerp(Ax,Bx,t), lerp(Ay,By,t), lerp(Az,Bz,t) )

hexLine(A,B):
  N = dist(A,B)
  for i in 0..N:
    P = cubeLerp(A,B, i/max(1,N))
    yield cubeRound(P)
```


## 9) Worked Examples

Assume `size = 18`, `sqrt(3) ≈ 1.732`.

1) Axial `(q=2,r=1)` → pixel:
   - `px = 18 * 1.5 * 2 = 54`
   - `py = 18 * 1.732 * (1 + 2/2) = 18 * 1.732 * 2 = 62.352`

2) Pixel `(sx,sy) = (110, 130)` with origin at offset `(0,0)` center `(ox,oy)`:
   - `px' = sx - ox`, `py' = sy - oy`
   - `qf = (2/3) * (px'/18)`
   - `rf = (py'/(1.732*18)) - (qf/2)`
   - Round `(qf,rf)` to nearest `(q,r)`, then convert to `(col,row)` via odd‑q.


## 10) Practical Notes

- Choose and document a single offset layout (odd‑q in this codebase) to avoid confusion with odd‑r.
- For hit‑testing, align your pixel origin with the center of a real cell (e.g., offset `(0,0)`), then use the axial inversion and rounding—this avoids per‑tile polygon point‑in‑polygon checks.
- Use axial/cube for pathfinding, distance, rotations, and patterns. Convert to/from offset/pixel only at the edges (UI, drawing, clicks).
- If you add pan/zoom, apply the screen/world transforms before/after the axial/pixel math.


## 11) Quick Reference (odd‑q vertical layout)

```
// axial → pixel (flat‑top)
px = size * 1.5 * q
py = size * sqrt(3) * (r + q/2)

// pixel → axial (fractional)
qf = (2/3) * (px / size)
rf = (py / (sqrt(3)*size)) - (qf/2)
// then cubeRound(qf, rf)

// offset(odd‑q) ↔ axial
q = col
r = row - floor(col/2)
col = q
row = r + floor(q/2)

// offset(odd‑q) → pixel (center)
W = 2*size; H = sqrt(3)*size; horiz = 0.75*W
cx = col * horiz + W/2
cy = row * H + H/2 + (col % 2) * (H/2)

// neighbors (dirs 0..5)
dirs = [(0,-1),(+1,-1),(+1,0),(0,+1),(-1,+1),(-1,0)]

// rotate cube 60°
CW:  (-y, -z, -x)
CCW: (-z, -x, -y)
```


---

Attribution: The formulas here follow established conventions popularized by Red Blob Games’ “Hexagonal Grids” guide and are adapted for this project’s flat‑top, odd‑q layout.

