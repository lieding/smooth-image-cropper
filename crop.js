class ImageCropTool {
  constructor() {
    this.canvas = document.getElementById('mainCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.resultCanvas = document.getElementById('resultCanvas');
    this.resultCtx = this.resultCanvas.getContext('2d');

    this.image = null;
    this.points = [];
    this.isAddingPoints = false;
    this.pathClosed = false;

    // 拖动相关属性
    this.isDragging = false;
    this.dragPointIndex = -1;
    this.dragOffset = { x: 0, y: 0 };

    this.pointRadius = 2.5;
    this.pointColor = '#ff0000';
    this.lineColor = '#00ff00';
    this.closedLineColor = '#0066cc';
    this.lineWidth = 2;

    this.initEventListeners();
  }

  initEventListeners() {
    // 文件输入
    document.getElementById('imageInput').addEventListener('change', (e) => {
      this.loadImage(e.target.files[0]);
    });

    // 平滑度控制
    document.getElementById('smoothInput').addEventListener('input', (e) => {
      document.getElementById('smoothValue').textContent = e.target.value;
      if (this.pathClosed) {
        this.redraw();
      }
    });

    // 鼠标事件
    this.canvas.addEventListener('mousedown', (e) => this.onMouseDown(e));
    this.canvas.addEventListener('mousemove', (e) => this.onMouseMove(e));
    this.canvas.addEventListener('mouseup', (e) => this.onMouseUp(e));

    // 触摸事件支持
    this.canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const touch = e.touches[0];
      const mouseEvent = new MouseEvent('mousedown', {
        clientX: touch.clientX,
        clientY: touch.clientY
      });
      this.canvas.dispatchEvent(mouseEvent);
    });

    this.canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      const touch = e.touches[0];
      const mouseEvent = new MouseEvent('mousemove', {
        clientX: touch.clientX,
        clientY: touch.clientY
      });
      this.canvas.dispatchEvent(mouseEvent);
    });

    this.canvas.addEventListener('touchend', (e) => {
      e.preventDefault();
      const mouseEvent = new MouseEvent('mouseup', {});
      this.canvas.dispatchEvent(mouseEvent);
    });
  }

  loadImage(file) {
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      this.image = new Image();
      this.image.onload = () => {
        this.resizeCanvas();
        this.points = [];
        this.redraw();
      };
      this.image.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  resizeCanvas() {
    if (!this.image) return;

    const maxWidth = 800;
    const maxHeight = 600;
    const imageRatio = this.image.width / this.image.height;
    const maxRatio = maxWidth / maxHeight;

    if (imageRatio > maxRatio) {
      this.canvas.width = maxWidth;
      this.canvas.height = maxWidth / imageRatio;
    } else {
      this.canvas.height = maxHeight;
      this.canvas.width = maxHeight * imageRatio;
    }

    // 重置状态
    this.points = [];
    this.pathClosed = false;
    this.isAddingPoints = false;
    this.isDragging = false;
    this.dragPointIndex = -1;
    this.updateUI();
  }

  getMousePos(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  }

  onMouseDown(e) {
    const mousePos = this.getMousePos(e);

    // 检查是否点击在某个点上（用于拖动）
    const pointIndex = this.getPointAt(mousePos.x, mousePos.y);
    if (pointIndex !== -1) {
      // 如果在添加点模式且点击的是第一个点且可以闭合，则闭合路径
      if (this.isAddingPoints && !this.pathClosed && pointIndex === 0 && this.points.length >= 3) {
        this.closePath();
        return;
      }

      // 否则开始拖动
      this.isDragging = true;
      this.dragPointIndex = pointIndex;
      this.dragOffset = {
        x: mousePos.x - this.points[pointIndex].x,
        y: mousePos.y - this.points[pointIndex].y
      };
      this.canvas.style.cursor = 'grabbing';
      return;
    }

    // 添加点模式
    if (!this.isAddingPoints || this.pathClosed) return;

    // 添加新点
    this.points.push({ x: mousePos.x, y: mousePos.y });
    this.updateUI();
    this.redraw();
  }

  onMouseMove(e) {
    const mousePos = this.getMousePos(e);

    // 处理拖动
    if (this.isDragging && this.dragPointIndex !== -1) {
      this.points[this.dragPointIndex] = {
        x: mousePos.x - this.dragOffset.x,
        y: mousePos.y - this.dragOffset.y
      };
      this.redraw();
      return;
    }

    // 鼠标悬停效果
    const pointIndex = this.getPointAt(mousePos.x, mousePos.y);
    if (pointIndex !== -1) {
      if (this.isAddingPoints && !this.pathClosed && pointIndex === 0 && this.points.length >= 3) {
        this.canvas.style.cursor = 'pointer';
      } else {
        this.canvas.style.cursor = 'grab';
      }
      return;
    }

    // 默认指针状态
    if (this.isAddingPoints && !this.pathClosed) {
      this.canvas.style.cursor = 'crosshair';
    } else {
      this.canvas.style.cursor = 'default';
    }
  }

  onMouseUp(e) {
    if (this.isDragging) {
      this.isDragging = false;
      this.dragPointIndex = -1;
      this.canvas.style.cursor = 'default';
    }
  }

  getPointAt(x, y) {
    for (let i = 0; i < this.points.length; i++) {
      const point = this.points[i];
      const distance = Math.sqrt(Math.pow(x - point.x, 2) + Math.pow(y - point.y, 2));
      if (distance <= this.pointRadius + 3) {
        return i;
      }
    }
    return -1;
  }

  // 创建平滑曲线路径
  createSmoothPath(ctx, points, smooth = 0.3) {
    if (points.length < 2) return;

    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);

    if (points.length === 2) {
      ctx.lineTo(points[1].x, points[1].y);
      return;
    }

    // 计算控制点
    const getControlPoints = (p0, p1, p2, smooth) => {
      const dx1 = p1.x - p0.x;
      const dy1 = p1.y - p0.y;
      const dx2 = p2.x - p1.x;
      const dy2 = p2.y - p1.y;

      const cp1x = p1.x - dx1 * smooth;
      const cp1y = p1.y - dy1 * smooth;
      const cp2x = p1.x + dx2 * smooth;
      const cp2y = p1.y + dy2 * smooth;

      return { cp1: { x: cp1x, y: cp1y }, cp2: { x: cp2x, y: cp2y } };
    };

    // 绘制平滑曲线
    for (let i = 1; i < points.length; i++) {
      const p0 = points[i - 1];
      const p1 = points[i];
      const p2 = points[(i + 1) % points.length];

      const { cp1, cp2 } = getControlPoints(p0, p1, p2, smooth);

      if (i === 1) {
        // 第一段曲线
        const firstControl = getControlPoints(points[points.length - 1], p0, p1, smooth);
        ctx.quadraticCurveTo(firstControl.cp2.x, firstControl.cp2.y, p1.x, p1.y);
      } else {
        ctx.quadraticCurveTo(cp1.x, cp1.y, p1.x, p1.y);
      }
    }

    if (this.pathClosed && points.length > 2) {
      // 闭合路径的最后一段
      const lastPoint = points[points.length - 1];
      const firstPoint = points[0];
      const secondPoint = points[1];
      
      const lastControl = getControlPoints(points[points.length - 2], lastPoint, firstPoint, smooth);
      const firstControl = getControlPoints(lastPoint, firstPoint, secondPoint, smooth);
      
      ctx.quadraticCurveTo(lastControl.cp2.x, lastControl.cp2.y, firstPoint.x, firstPoint.y);
    }
  }

  redraw() {
    // 清除画布
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // 绘制图片
    if (this.image) {
      this.ctx.drawImage(this.image, 0, 0, this.canvas.width, this.canvas.height);
    }

    if (this.points.length > 0) {
      const smoothValue = parseFloat(document.getElementById('smoothInput').value);

      // 绘制连接线
      if (this.points.length > 1) {
        if (this.pathClosed && this.points.length >= 3) {
          // 绘制平滑闭合路径
          this.createSmoothPath(this.ctx, this.points, smoothValue);
          this.ctx.closePath();
          this.ctx.fillStyle = 'rgba(0, 102, 204, 0.1)';
          this.ctx.fill();
          this.ctx.strokeStyle = this.closedLineColor;
        } else {
          // 绘制普通连接线
          this.ctx.beginPath();
          this.ctx.moveTo(this.points[0].x, this.points[0].y);
          for (let i = 1; i < this.points.length; i++) {
            this.ctx.lineTo(this.points[i].x, this.points[i].y);
          }
          this.ctx.strokeStyle = this.lineColor;
        }
        this.ctx.lineWidth = this.lineWidth;
        this.ctx.stroke();
      }

      // 绘制控制点
      this.points.forEach((point, index) => {
        this.ctx.beginPath();
        this.ctx.arc(point.x, point.y, this.pointRadius, 0, 2 * Math.PI);

        // 被拖动的点使用特殊颜色
        if (this.isDragging && index === this.dragPointIndex) {
          this.ctx.fillStyle = '#ff6600';
        }
        // 第一个点用特殊颜色表示
        else if (index === 0 && this.points.length >= 3 && !this.pathClosed) {
          this.ctx.fillStyle = '#00ff00';
        } else {
          this.ctx.fillStyle = this.pointColor;
        }
        this.ctx.fill();
        this.ctx.strokeStyle = '#ffffff';
        this.ctx.lineWidth = 2;
        this.ctx.stroke();
      });

      // 如果有3个以上的点且未闭合，绘制虚线到第一个点的提示
      if (this.points.length >= 3 && !this.pathClosed && this.isAddingPoints) {
        this.ctx.setLineDash([5, 5]);
        this.ctx.beginPath();
        this.ctx.moveTo(this.points[this.points.length - 1].x, this.points[this.points.length - 1].y);
        this.ctx.lineTo(this.points[0].x, this.points[0].y);
        this.ctx.strokeStyle = '#999999';
        this.ctx.lineWidth = 1;
        this.ctx.stroke();
        this.ctx.setLineDash([]);
      }
    }
  }

  toggleAddMode() {
    this.isAddingPoints = !this.isAddingPoints;
    this.updateUI();

    if (!this.isAddingPoints) {
      this.canvas.style.cursor = 'default';
    } else {
      this.canvas.style.cursor = 'crosshair';
    }
  }

  closePath() {
    if (this.points.length < 3) {
      alert('至少需要3个点才能闭合路径');
      return;
    }

    this.pathClosed = true;
    this.isAddingPoints = false;
    this.updateUI();
    this.canvas.style.cursor = 'default';
    this.redraw();
  }

  updateUI() {
    const addBtn = document.getElementById('addPointBtn');
    const closeBtn = document.getElementById('closePathBtn');

    if (this.isAddingPoints) {
      addBtn.textContent = '停止添加';
      addBtn.className = 'danger-btn';
    } else {
      addBtn.textContent = '添加点模式';
      addBtn.className = 'primary-btn';
    }

    closeBtn.disabled = this.points.length < 3 || this.pathClosed;
    closeBtn.style.opacity = closeBtn.disabled ? '0.5' : '1';
  }

  clearPoints() {
    this.points = [];
    this.pathClosed = false;
    this.isAddingPoints = false;
    this.isDragging = false;
    this.dragPointIndex = -1;
    this.updateUI();
    this.canvas.style.cursor = 'default';
    this.redraw();
  }

  cropImage() {
    if (!this.image || !this.pathClosed || this.points.length < 3) {
      alert('请先加载图片、设置至少3个控制点并闭合路径');
      return;
    }

    const margin = parseInt(document.getElementById('marginInput').value) || 0;
    const smoothValue = parseFloat(document.getElementById('smoothInput').value);

    const minX = Math.min(...this.points.map(p => p.x));
    const maxX = Math.max(...this.points.map(p => p.x));
    const minY = Math.min(...this.points.map(p => p.y));
    const maxY = Math.max(...this.points.map(p => p.y));

    const width = maxX - minX;
    const height = maxY - minY;

    this.resultCanvas.width = width + margin * 2;
    this.resultCanvas.height = height + margin * 2;
    this.resultCtx.clearRect(0, 0, this.resultCanvas.width, this.resultCanvas.height);

    const adjustedPoints = this.points.map(point => ({
      x: point.x - minX + margin,
      y: point.y - minY + margin
    }));

    this.resultCtx.save();
    this.resultCtx.imageSmoothingEnabled = true;
    this.resultCtx.imageSmoothingQuality = 'high';

    // 1. First, draw the path and use a thick stroke to create the border
    if (margin > 0) {
      this.createSmoothPath(this.resultCtx, adjustedPoints, smoothValue);
      this.resultCtx.closePath();
      this.resultCtx.strokeStyle = 'white';
      // The line width needs to be twice the margin, as it's centered on the path
      this.resultCtx.lineWidth = margin * 2;
      this.resultCtx.stroke();
    }

    // 2. Now, create the clipping path for the image itself
    this.createSmoothPath(this.resultCtx, adjustedPoints, smoothValue);
    this.resultCtx.closePath();
    this.resultCtx.clip();

    // 3. Draw the image within the clipped area
    const scaleX = this.canvas.width / this.image.width;
    const scaleY = this.canvas.height / this.image.height;
    
    this.resultCtx.drawImage(
      this.image,
      minX / scaleX, minY / scaleY,
      width / scaleX, height / scaleY,
      margin, margin,
      width, height
    );

    this.resultCtx.restore();

    this.resultCanvas.style.display = 'block';
  }

  downloadResult() {
    if (this.resultCanvas.style.display === 'none') {
      alert('请先剪裁图片');
      return;
    }

    const link = document.createElement('a');
    link.download = 'cropped-image.jpg';
    link.href = this.resultCanvas.toDataURL('image/jpg');
    link.click();
  }
}

// 全局函数
let cropTool;

window.onload = function () {
  cropTool = new ImageCropTool();
};

function toggleAddMode() {
  cropTool.toggleAddMode();
}

function closePath() {
  cropTool.closePath();
}

function clearPoints() {
  cropTool.clearPoints();
}

function cropImage() {
  cropTool.cropImage();
}

function downloadResult() {
  cropTool.downloadResult();
}