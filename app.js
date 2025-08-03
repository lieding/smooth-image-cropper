const bgUpload = document.getElementById("bg-upload");
const topUpload = document.getElementById("top-upload");
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const exportBtn = document.getElementById("export-btn");

let backgroundImg = null;

// Object to hold all properties of the top image
let topImgState = {
  img: null,
  x: canvas.width / 2,
  y: canvas.height / 2,
  scale: 1,
  rotation: 0, // in radians
  handleSize: 10,
  activeHandle: null,
};

let isDragging = false;
let dragStart = { x: 0, y: 0 };

// --- Image Loading ---

bgUpload.addEventListener("change", (e) =>
  loadAndDraw(e, (img) => {
    backgroundImg = img;
  })
);

topUpload.addEventListener("change", (e) =>
  loadAndDraw(e, (img) => {
    topImgState.img = img;
    // Reset position to center when new image is loaded
    topImgState.x = canvas.width / 2;
    topImgState.y = canvas.height / 2;
    topImgState.scale = 1;
    topImgState.rotation = 0;
  })
);

function loadAndDraw(event, callback) {
  const file = event.target.files[0];
  if (file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        callback(img);
        redrawCanvas();
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }
}

// --- Drawing ---

function redrawCanvas() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawBackground();
  if (topImgState.img) {
    drawTopImageWithHandles();
  }
}

function drawBackground() {
  if (backgroundImg) {
    const canvasAspectRatio = canvas.width / canvas.height;
    const imgAspectRatio = backgroundImg.width / backgroundImg.height;
    let renderableHeight, renderableWidth, xStart, yStart;

    if (imgAspectRatio < canvasAspectRatio) {
      renderableHeight = canvas.height;
      renderableWidth =
        backgroundImg.width * (renderableHeight / backgroundImg.height);
      xStart = (canvas.width - renderableWidth) / 2;
      yStart = 0;
    } else {
      renderableWidth = canvas.width;
      renderableHeight =
        backgroundImg.height * (renderableWidth / backgroundImg.width);
      xStart = 0;
      yStart = (canvas.height - renderableHeight) / 2;
    }
    ctx.drawImage(
      backgroundImg,
      xStart,
      yStart,
      renderableWidth,
      renderableHeight
    );
  }
}

function drawTopImageWithHandles() {
  const { img, x, y, scale, rotation } = topImgState;
  const w = img.width * scale;
  const h = img.height * scale;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);

  // Draw image
  ctx.drawImage(img, -w / 2, -h / 2, w, h);

  // Draw bounding box
  ctx.strokeStyle = "rgba(0, 150, 255, 0.8)";
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 5]);
  ctx.strokeRect(-w / 2, -h / 2, w, h);
  ctx.setLineDash([]);

  // Draw handles
  drawHandle(w / 2, h / 2, "scale"); // Bottom-right for scale
  drawHandle(w / 2, -h / 2, "rotate"); // Top-right for rotate

  ctx.restore();
}

function drawHandle(x, y, type) {
  ctx.save();
  ctx.fillStyle = "rgba(0, 150, 255, 0.9)";
  ctx.strokeStyle = "#FFF";
  ctx.lineWidth = 2;

  ctx.beginPath();
  if (type === "rotate") {
    // ctx.arc(x, y, topImgState.handleSize, 0, 2 * Math.PI);
  } else {
    ctx.rect(
      x - topImgState.handleSize / 2,
      y - topImgState.handleSize / 2,
      topImgState.handleSize,
      topImgState.handleSize
    );
  }
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

// --- Mouse Event Handling ---

canvas.addEventListener("mousedown", (e) => {
  const pos = getMousePos(e);
  topImgState.activeHandle = getActiveHandle(pos);

  if (topImgState.activeHandle) {
    isDragging = true;
    dragStart = pos;
  } else if (isPointInImage(pos)) {
    isDragging = true;
    dragStart = { x: pos.x - topImgState.x, y: pos.y - topImgState.y };
  }
});

canvas.addEventListener("mouseup", () => {
  isDragging = false;
  topImgState.activeHandle = null;
  redrawCanvas();
});

canvas.addEventListener("mouseleave", () => {
  isDragging = false;
  topImgState.activeHandle = null;
  redrawCanvas();
});

let rotationTimeout

canvas.addEventListener("mousemove", (e) => {
  const pos = getMousePos(e);

  if (isDragging) {
    if (topImgState.activeHandle === "scale") {
      const centerX = topImgState.x;
      const centerY = topImgState.y;
      const initialDist = Math.hypot(
        dragStart.x - centerX,
        dragStart.y - centerY
      );
      const currentDist = Math.hypot(pos.x - centerX, pos.y - centerY);
      topImgState.scale *= currentDist / initialDist;
      dragStart = pos; // Update drag start for smooth scaling
    } else if (topImgState.activeHandle === "rotate") {
      // if (rotationTimeout) return;
      // rotationTimeout = setTimeout(() => rotationTimeout = null, 300);
      // const angle = Math.atan2(pos.y - topImgState.y, pos.x - topImgState.x);
      // topImgState.rotation += (angle > 0 ? 1 : -1) * 0.01 * Math.PI;
    } else if (topImgState.activeHandle === "image") {
      // This is an implicit handle
      topImgState.x = pos.x - dragStart.x;
      topImgState.y = pos.y - dragStart.y;
    }
    redrawCanvas();
  } else {
    // Change cursor based on hover
    const handle = getActiveHandle(pos);
    if (handle) {
      canvas.style.cursor = handle === "rotate" ? '' : "se-resize";
    } else if (isPointInImage(pos)) {
      canvas.style.cursor = "grab";
    } else {
      canvas.style.cursor = "default";
    }
  }
});

// --- Helper Functions ---

function getMousePos(evt) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: evt.clientX - rect.left,
    y: evt.clientY - rect.top,
  };
}

function getHandleCoordinates() {
  const { x, y, scale, rotation, img } = topImgState;
  const w = img.width * scale;
  const h = img.height * scale;

  // Get corners relative to image center
  const corners = [
    { x: w / 2, y: h / 2 }, // Bottom-right (scale)
    { x: w / 2, y: -h / 2 }, // Top-right (rotate)
  ];

  // Rotate corners and translate to canvas space
  const rotatedCorners = corners.map((corner) => ({
    x: corner.x * Math.cos(rotation) - corner.y * Math.sin(rotation) + x,
    y: corner.x * Math.sin(rotation) + corner.y * Math.cos(rotation) + y,
  }));

  return {
    scale: rotatedCorners[0],
    rotate: rotatedCorners[1],
  };
}

function getActiveHandle(pos) {
  if (!topImgState.img) return null;

  const handles = getHandleCoordinates();
  for (const [name, handlePos] of Object.entries(handles)) {
    if (
      Math.hypot(pos.x - handlePos.x, pos.y - handlePos.y) <
      topImgState.handleSize
    ) {
      return name;
    }
  }
  return null;
}

function isPointInImage(pos) {
  if (!topImgState.img) return null;

  // A simplified check is often good enough: check against the non-rotated bounding box
  // A more precise (but complex) method would involve inverse transforming the point
  const { x, y, scale, img } = topImgState;
  const w = img.width * scale;
  const h = img.height * scale;

  if (
    pos.x >= x - w / 2 &&
    pos.x <= x + w / 2 &&
    pos.y >= y - h / 2 &&
    pos.y <= y + h / 2
  ) {
    topImgState.activeHandle = "image"; // Set an implicit handle for dragging
    return true;
  }
  return false;
}

// --- Export ---

exportBtn.addEventListener("click", () => {
  // Temporarily redraw without handles for a clean export
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawBackground();
  if (topImgState.img) {
    const { img, x, y, scale, rotation } = topImgState;
    const w = img.width * scale;
    const h = img.height * scale;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  const dataUrl = canvas.toDataURL("image/png");
  const link = document.createElement("a");
  link.download = "merged-image.png";
  link.href = dataUrl;
  link.click();

  // Redraw with handles again for continued editing
  redrawCanvas();
});
