'use strict';

let gl;                         // The webgl context.
let surface;                    // A surface model
let shProgram;                  // A shader program
let spaceball;                  // A SimpleRotator object that lets the user rotate the view by mouse.

// CGW - Texture rotation state
let textureRotationAngle = 0;

// Normalized surface parameters
let pivotU = 0.5;
let pivotV = 0.5;

// CGW - Rotation center movement step
const PIVOT_STEP = 0.02;

// CGW - 2D texture visualization
let uvCanvas = null;
let uvContext = null;
let uvTextureImage = null;

function deg2rad(angle) {
    return angle * Math.PI / 180;
}


// Constructor

function ShaderProgram(name, program) {

    this.name = name;
    this.prog = program;

    // Vertex attributes
    this.iAttribVertex = -1;
    this.iAttribNormal = -1;
    this.iAttribTexCoords = -1;
    this.iAttribTangent = -1;

    // Uniform variables
    this.iColor = null;
    this.iModelViewMatrix = null;
    this.iModelViewProjectionMatrix = null;
    this.iLightPosition = null;

    // Texture samplers
    this.iTMU0 = null;
    this.iTMU1 = null;
    this.iTMU2 = null;

    // Normal mapping control
    this.iNormalMapStrength = null;

    // CGW - Texture rotation uniforms
    this.iTextureRotationAngle = null;
    this.iTextureRotationCenter = null;

    this.Use = function() {
        gl.useProgram(this.prog);
    };
}

function resizeCanvas() {
    const canvas = gl.canvas;
    const rect = canvas.getBoundingClientRect();

    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const width = Math.max(
        1,
        Math.round(rect.width * dpr)
    );

    const height = Math.max(
        1,
        Math.round(rect.height * dpr)
    );

    if (canvas.width !== width ||
        canvas.height !== height) {

        canvas.width = width;
        canvas.height = height;
    }

    gl.viewport(0, 0, canvas.width, canvas.height);
}


/* Draws a colored cube, along with a set of coordinate axes.
 * (Note that the use of the above drawPrimitive function is not an efficient
 * way to draw with WebGL.  Here, the geometry is so simple that it doesn't matter.)
 */
function draw() {
    resizeCanvas();

    gl.clearColor(0,0,0,1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    
    /* Set the values of the projection transformation */
    let aspect = gl.canvas.width / gl.canvas.height;

    let projection = m4.perspective(
        Math.PI / 8,
        aspect,
        8,
        12
    ); 
    
    /* Get the view matrix from the SimpleRotator object.*/
    let modelView = spaceball.getViewMatrix();

    let rotateToPointZero = m4.axisRotation([0.707,0.707,0], 0.7);
    let translateToPointZero = m4.translation(0,0,-10);

    let matAccum0 = m4.multiply(rotateToPointZero, modelView );
    let matAccum1 = m4.multiply(translateToPointZero, matAccum0 );
        
    /* Multiply the projection matrix times the modelview matrix to give the
       combined transformation matrix, and send that to the shader program. */
    let modelViewProjection = m4.multiply(projection, matAccum1 );

    gl.uniformMatrix4fv(shProgram.iModelViewProjectionMatrix, false, modelViewProjection );

    // Send ModelView matrix to the vertex shader
    gl.uniformMatrix4fv(
        shProgram.iModelViewMatrix,
        false,
        matAccum1
    );

    // Rotating point light around the surface
    const time = performance.now() * 0.001;

    // Rotation speed (radians per second)
    const speed = 0.7;

    const angle = time * speed;

    // Circular path radius
    const radius = 3.0;

    // Light position in model coordinates
    const lightModel = [
        radius * Math.cos(angle),
        2.0,
        radius * Math.sin(angle)
    ];

    // Transform light position into eye coordinates
    const lightEye = [
        matAccum1[0] * lightModel[0] +
        matAccum1[4] * lightModel[1] +
        matAccum1[8] * lightModel[2] +
        matAccum1[12],

        matAccum1[1] * lightModel[0] +
        matAccum1[5] * lightModel[1] +
        matAccum1[9] * lightModel[2] +
        matAccum1[13],

        matAccum1[2] * lightModel[0] +
        matAccum1[6] * lightModel[1] +
        matAccum1[10] * lightModel[2] +
        matAccum1[14]
    ];

    // Pass light position to GPU
    gl.uniform3fv(
        shProgram.iLightPosition,
        lightEye
    );
    
    // White base color preserves diffuse texture colors
    gl.uniform4fv(
        shProgram.iColor,
        [1.0, 1.0, 1.0, 1.0]
    );

    // Assign texture units to shader samplers
    gl.uniform1i(shProgram.iTMU0, 0);
    gl.uniform1i(shProgram.iTMU1, 1);
    gl.uniform1i(shProgram.iTMU2, 2);

    // Read normal mapping toggle
    const normalMapEnabled =
        document.getElementById(
            "normal-map-toggle"
        ).checked;

    // Enable or disable normal mapping
    gl.uniform1f(
        shProgram.iNormalMapStrength,
        normalMapEnabled ? 1.0 : 0.0
    );

    // CGW - Pass texture rotation angle to GPU
    gl.uniform1f(
        shProgram.iTextureRotationAngle,
        deg2rad(textureRotationAngle)
    );

    // CGW - Pass texture rotation center to GPU
    gl.uniform2f(
        shProgram.iTextureRotationCenter,
        pivotV,
        pivotU
    );

    // Draw the textured pear surface
    surface.Draw();
}

// Continuous rendering animation
function animate() {
    draw();
    requestAnimationFrame(animate);
}

// Rebuild the surface when U or V changes
function updateSurface() {

    // Read slider values
    const u = Number(
        document.getElementById("u-slider").value
    );

    const v = Number(
        document.getElementById("v-slider").value
    );

    // Update surface granularity
    surface.uSegments = u;
    surface.vSegments = v;

    // Regenerate vertices, normals and indices
    const mesh = surface.GenerateTriangleMesh();
    
    // Upload updated geometry and texture data
    surface.BufferData(
        mesh.vertices,
        mesh.indices,
        mesh.normals,
        mesh.texCoords,
        mesh.tangents
    );

    // Update slider labels
    document.getElementById("u-value").textContent = u;
    document.getElementById("v-value").textContent = v;

    // Update statistics
    document.getElementById("u-stat").textContent = u;
    document.getElementById("v-stat").textContent = v;

    document.getElementById("triangles-stat").textContent =
        mesh.indices.length / 3;
}

// Initialize U and V sliders
function initSurfaceControls() {

    const uSlider =
        document.getElementById("u-slider");

    const vSlider =
        document.getElementById("v-slider");

    // Set initial values from the model
    uSlider.value = surface.uSegments;
    vSlider.value = surface.vSegments;

    // Rebuild surface when slider changes
    uSlider.addEventListener("input", updateSurface);
    vSlider.addEventListener("input", updateSurface);

    // Synchronize labels and statistics
    updateSurface();
}

// CGW - Initialize the 2D texture visualization
function initUVPreview() {

    uvCanvas =
        document.getElementById("uvcanvas");

    uvContext =
        uvCanvas.getContext("2d");

    // Load the existing diffuse texture
    uvTextureImage = new Image();

    uvTextureImage.addEventListener("load", () => {
        drawUVPreview();
    });

    uvTextureImage.addEventListener("error", () => {
        console.error("Failed to load UV preview texture");
    });

    uvTextureImage.src =
        "textures/pear_diffuse.png";
}

// CGW - Draw transformed texture in 2D coordinate space
function drawUVPreview() {

    // Wait until the texture image is loaded
    if (
        !uvContext ||
        !uvTextureImage ||
        !uvTextureImage.complete ||
        uvTextureImage.naturalWidth === 0
    ) {
        return;
    }

    const ctx = uvContext;

    const width = uvCanvas.width;
    const height = uvCanvas.height;

    // Clear the previous frame
    ctx.clearRect(0, 0, width, height);

    // Convert surface coordinates to canvas coordinates
    const centerX = pivotV * width;
    const centerY = (1 - pivotU) * height;

    // Convert rotation angle to radians
    const angle = deg2rad(textureRotationAngle);

    // Save the initial transformation
    ctx.save();

    // Translate the rotation center to the origin
    ctx.translate(centerX, centerY);

    // Canvas Y axis is directed downwards
    ctx.rotate(-angle);

    // Translate back to the original position
    ctx.translate(-centerX, -centerY);

    // Draw repeated texture tiles
    for (let x = -2; x <= 2; x++) {

        for (let y = -2; y <= 2; y++) {

            ctx.drawImage(
                uvTextureImage,
                x * width,
                y * height,
                width,
                height
            );
        }
    }

    // Restore the original coordinate system
    ctx.restore();

    // Draw the UV coordinate grid
    drawUVGrid();

    // Draw the rotation center
    drawUVMarker(centerX, centerY);
}

// CGW - Draw UV coordinate grid
function drawUVGrid() {

    const ctx = uvContext;

    const width = uvCanvas.width;
    const height = uvCanvas.height;

    const divisions = 10;

    ctx.save();

    ctx.strokeStyle =
        "rgba(255, 255, 255, 0.25)";

    ctx.lineWidth = 1;

    // Draw vertical and horizontal grid lines
    for (let i = 0; i <= divisions; i++) {

        const x = width * i / divisions;
        const y = height * i / divisions;

        // Vertical line
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();

        // Horizontal line
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
    }

    // Draw the texture coordinate boundary
    ctx.strokeStyle =
        "rgba(255, 255, 255, 0.9)";

    ctx.lineWidth = 3;

    ctx.strokeRect(
        1,
        1,
        width - 2,
        height - 2
    );

    ctx.restore();
}

// CGW - Draw the rotation center in UV space
function drawUVMarker(centerX, centerY) {

    const ctx = uvContext;

    const width = uvCanvas.width;
    const height = uvCanvas.height;

    ctx.save();

    // Draw dashed coordinate guide lines
    ctx.strokeStyle =
        "rgba(255, 255, 255, 0.85)";

    ctx.lineWidth = 1.5;

    ctx.setLineDash([6, 6]);

    // Vertical guide line
    ctx.beginPath();
    ctx.moveTo(centerX, 0);
    ctx.lineTo(centerX, height);
    ctx.stroke();

    // Horizontal guide line
    ctx.beginPath();
    ctx.moveTo(0, centerY);
    ctx.lineTo(width, centerY);
    ctx.stroke();

    ctx.setLineDash([]);

    // Draw the marker, including the periodic V seam
    for (let i = -1; i <= 1; i++) {

        const markerX = centerX + i * width;

        ctx.beginPath();

        ctx.arc(
            markerX,
            centerY,
            7,
            0,
            2 * Math.PI
        );

        ctx.fillStyle = "#ff1919";
        ctx.fill();

        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.5;
        ctx.stroke();
    }

    ctx.restore();
}

// CGW - Update texture rotation interface
function updateTextureControls() {

    document.getElementById("rotation-slider").value =
        textureRotationAngle;

    document.getElementById("rotation-value").textContent =
        textureRotationAngle + "°";

    document.getElementById("pivot-u").textContent =
        pivotU.toFixed(2);

    document.getElementById("pivot-v").textContent =
        pivotV.toFixed(2);

    drawUVPreview();
}

// CGW - Move rotation center using keyboard
function handleTextureKeyboard(event) {

    // Ignore browser shortcuts
    if (event.ctrlKey || event.altKey || event.metaKey) {
        return;
    }

    switch (event.code) {

        case "KeyA":
            pivotU -= PIVOT_STEP;
            break;

        case "KeyD":
            pivotU += PIVOT_STEP;
            break;

        case "KeyW":
            pivotV += PIVOT_STEP;
            break;

        case "KeyS":
            pivotV -= PIVOT_STEP;
            break;

        default:
            return;
    }

    // Keep U within the valid surface range
    pivotU = Math.max(0, Math.min(1, pivotU));

    // Wrap V around the periodic surface
    pivotV = ((pivotV % 1) + 1) % 1;

    // Prevent default browser behavior
    event.preventDefault();

    // Update displayed coordinates
    updateTextureControls();
}

// CGW - Reset texture transformation
function resetTextureRotation() {

    textureRotationAngle = 0;

    pivotU = 0.5;
    pivotV = 0.5;

    updateTextureControls();
}

// CGW - Initialize texture rotation controls
function initTextureControls() {

    const rotationSlider =
        document.getElementById("rotation-slider");

    const resetButton =
        document.getElementById("reset-texture");

    // Synchronize initial interface values
    updateTextureControls();

   // Update rotation angle
    rotationSlider.addEventListener("input", () => {

        textureRotationAngle =
            Number(rotationSlider.value);

        updateTextureControls();
    });

    // Keyboard movement of the rotation center
    window.addEventListener(
        "keydown",
        handleTextureKeyboard
    );

    // Reset texture transformation
    resetButton.addEventListener(
        "click",
        resetTextureRotation
    );
}

/* Initialize the WebGL context. Called from init() */
function initGL() {
    let prog = createProgram( gl, vertexShaderSource, fragmentShaderSource );

    shProgram = new ShaderProgram('Basic', prog);
    shProgram.Use();

    
    // Vertex attributes
    shProgram.iAttribVertex =
        gl.getAttribLocation(prog, "vertex");

    shProgram.iAttribNormal =
        gl.getAttribLocation(prog, "normal");
    
    // Texture coordinates attribute
    shProgram.iAttribTexCoords =
        gl.getAttribLocation(prog, "tex");

    // Tangent attribute
    shProgram.iAttribTangent =
        gl.getAttribLocation(prog, "tangent");


    // Matrices
    shProgram.iModelViewMatrix =
        gl.getUniformLocation(
            prog,
            "ModelViewMatrix"
        );

    shProgram.iModelViewProjectionMatrix =
        gl.getUniformLocation(
            prog,
            "ModelViewProjectionMatrix"
        );

    // Light and material color
    shProgram.iLightPosition =
        gl.getUniformLocation(
            prog,
            "LightPosition"
        );

    shProgram.iColor =
        gl.getUniformLocation(prog, "color");
    
    // Diffuse texture sampler
    shProgram.iTMU0 =
        gl.getUniformLocation(prog, "iTMU0");

    // Specular texture sampler
    shProgram.iTMU1 =
        gl.getUniformLocation(prog, "iTMU1");

    // Normal texture sampler
    shProgram.iTMU2 =
        gl.getUniformLocation(prog, "iTMU2");

    // Normal mapping strength
    shProgram.iNormalMapStrength =
        gl.getUniformLocation(
            prog,
            "NormalMapStrength"
        );

    // CGW - Texture rotation angle
    shProgram.iTextureRotationAngle =
        gl.getUniformLocation(
            prog,
            "TextureRotationAngle"
        );

    // CGW - Texture rotation center
    shProgram.iTextureRotationCenter =
        gl.getUniformLocation(
            prog,
            "TextureRotationCenter"
        );

    surface = new Model('Pear Surface', 40, 48);

    // Generate indexed triangle mesh
    const mesh = surface.GenerateTriangleMesh();

    // Upload geometry and texture data to GPU
    surface.BufferData(
        mesh.vertices,
        mesh.indices,
        mesh.normals,
        mesh.texCoords,
        mesh.tangents
    );
    
    // Load diffuse texture
    surface.idTextureDiffuse = LoadTexture(
        "textures/pear_diffuse.png",
        [185, 190, 76, 255]
    );

    // Load specular texture
    surface.idTextureSpecular = LoadTexture(
        "textures/pear_specular.png",
        [55, 55, 55, 255]
    );

    // Load normal texture
    surface.idTextureNormal = LoadTexture(
        "textures/pear_normal.png",
        [128, 128, 255, 255]
    );

    console.log(
        "Vertices:",
        mesh.vertices.length / 3
    );

    console.log(
        "Triangles:",
        mesh.indices.length / 3
    );

    gl.enable(gl.DEPTH_TEST);
}


/* Creates a program for use in the WebGL context gl, and returns the
 * identifier for that program.  If an error occurs while compiling or
 * linking the program, an exception of type Error is thrown.  The error
 * string contains the compilation or linking error.  If no error occurs,
 * the program identifier is the return value of the function.
 * The second and third parameters are strings that contain the
 * source code for the vertex shader and for the fragment shader.
 */
function createProgram(gl, vShader, fShader) {
    let vsh = gl.createShader( gl.VERTEX_SHADER );
    gl.shaderSource(vsh,vShader);
    gl.compileShader(vsh);
    if ( ! gl.getShaderParameter(vsh, gl.COMPILE_STATUS) ) {
        throw new Error("Error in vertex shader:  " + gl.getShaderInfoLog(vsh));
     }
    let fsh = gl.createShader( gl.FRAGMENT_SHADER );
    gl.shaderSource(fsh, fShader);
    gl.compileShader(fsh);
    if ( ! gl.getShaderParameter(fsh, gl.COMPILE_STATUS) ) {
       throw new Error("Error in fragment shader:  " + gl.getShaderInfoLog(fsh));
    }
    let prog = gl.createProgram();
    gl.attachShader(prog,vsh);
    gl.attachShader(prog, fsh);
    gl.linkProgram(prog);
    if ( ! gl.getProgramParameter( prog, gl.LINK_STATUS) ) {
       throw new Error("Link error in program:  " + gl.getProgramInfoLog(prog));
    }
    return prog;
}


/**
 * initialization function that will be called when the page has loaded
 */
function init() {
    let canvas;
    try {
        canvas = document.getElementById("webglcanvas");
        gl = canvas.getContext("webgl");
        if ( ! gl ) {
            throw "Browser does not support WebGL";
        }
    }
    catch (e) {
        document.getElementById("canvas-holder").innerHTML =
            "<p>Sorry, could not get a WebGL graphics context.</p>";
        return;
    }
    try {
        initGL();  // initialize the WebGL graphics context
    }
    catch (e) {
        document.getElementById("canvas-holder").innerHTML =
            "<p>Sorry, could not initialize the WebGL graphics context: " + e + "</p>";
        return;
    }

    spaceball = new TrackballRotator(canvas, draw, 0);

    window.addEventListener("resize", draw);

    initSurfaceControls();
    initUVPreview();
    initTextureControls();

    requestAnimationFrame(animate);
}
