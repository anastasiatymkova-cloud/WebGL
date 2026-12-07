# WebGL CGW — Variant 18

## Operations on Texture Coordinates: Texture Rotation
This project extends the Control Task by implementing
texture rotation around a user-defined point on a
pear-shaped mathematical surface.

**Variant 18 — Texture Rotation**

## Surface Model
The application renders a surface of revolution
defined by the following equation:

z³(a − z) − b²(x² + y²) = 0

The surface is generated parametrically using indexed
triangles, analytic vertex normals and tangent vectors.

## Implemented Features

### CGW Features
- Texture rotation from -180° to +180°.
- Rotation around a user-defined point.
- Keyboard-based rotation center movement.
- Rotation center visualization on the 3D surface.
- Synchronized 2D and 3D visualizations.
- Interactive UV coordinate grid.
- Simultaneous transformation of diffuse, specular
  and normal textures.
- Texture repetition outside the original UV range.
- Tangent-space normal component reorientation.
- Reset texture transformation.

### Preserved Features
- Interactive 3D model rotation.
- Adjustable U and V surface segments.
- Diffuse, specular and normal texture mapping.
- Gram-Schmidt orthogonalization with normal priority.
- TBN matrix construction.
- Per-pixel lighting.
- Rotating point light source.
- Normal Mapping ON/OFF control.

## Mathematical Background
Texture rotation around an arbitrary point is
performed using the following transformation:

P' = C + R(-α)(P - C)

Where:
- P — original texture coordinates.
- C — rotation center.
- α — user-defined rotation angle.
- R — two-dimensional rotation matrix.
- P' — transformed texture coordinates used
  for texture sampling.

The surface parameters are normalized to [0, 1].

Texture coordinate correspondence:
- s = normalized v
- t = normalized u

The transformation is performed in the fragment
shader without modifying the surface geometry.

## Controls
Rotation Angle - Rotate textures
A - Decrease U coordinate
D - Increase U coordinate
W - Increase V coordinate
S - Decrease V coordinate
Mouse Drag - Rotate the 3D model
U/V Sliders - Adjust surface granularity
Normal Mapping - Enable or disable normal mapping
Reset - Restore the initial texture transformation

## Project Structure
- `index.html` — graphical user interface.
- `main.js` — WebGL initialization, texture rotation
  controls and 2D visualization.
- `Model.js` — surface geometry and GPU buffers.
- `shader.gpu` — texture coordinate transformation,
  normal mapping and lighting.
- `TextureHandler.js` — texture loading and repetition.
- `generate_textures.py` — procedural texture generation.
- `textures/` — diffuse, specular and normal textures.
- `Utils/` — matrix operations and trackball rotation.

## How to Run
1. Clone the repository.
2. Switch to the CGW branch.
3. Open the project folder in Visual Studio Code.
4. Start a local server using:

   ```bash
   python -m http.server 8000
   ```

5. Open http://localhost:8000/index.html
6. Adjust the rotation angle and use WASD keys
   to move the rotation center.

## Technologies
- WebGL 1.0
- GLSL
- JavaScript
- HTML5 Canvas
- HTML
- CSS
- Python and Pillow

## Author
TR-62mp Anastasiia Tymkova
Variant 18
Branch: CGW