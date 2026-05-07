import { Shape, Point, BrushPath, LineShape, RectShape, EllipseShape, TextShape } from './types';

export class Editor {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private image: HTMLImageElement | null = null;
  
  // State
  private shapes: Shape[] = [];
  private history: string[] = []; // JSON strings for deep copy
  private historyIndex: number = -1;
  
  // Viewport
  private scale: number = 1;
  private rotation: number = 0; // In radians
  private offsetX: number = 0;
  private offsetY: number = 0;
  
  // Interaction
  private isDragging: boolean = false;
  private lastMouse: Point = { x: 0, y: 0 };
  private startMouse: Point = { x: 0, y: 0 }; // For drag start
  
  // Dragging Shape
  private draggingShape: Shape | null = null;
  private dragOffset: Point = { x: 0, y: 0 };
  private isDraggingShape: boolean = false;
  
  // Tools
  private currentTool: string = 'drag';
  private currentColor: string = '#FF0000';
  private currentLineWidth: number = 5;
  private isFilled: boolean = false;
  private currentShape: Shape | null = null; // Shape being drawn
  
  // Options
  private isShiftPressed: boolean = false;
  private currentBrushCap: 'round' | 'square' = 'round';
  private currentFontSize: number = 24;
  private currentFontFamily: string = 'Arial';
  private currentTextAlign: 'left' | 'center' | 'right' = 'left';

  // Active Input
  private activeInput: HTMLTextAreaElement | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    
    this.setupEvents();
    this.resize();
    
    // Initial history
    this.saveState();
  }

  public loadImage(src: string) {
    const img = new Image();
    img.onload = () => {
      if (img.width === 0 || img.height === 0) {
        console.error("Image has 0 dimensions");
        return;
      }
      
      // Clear previous state
      this.shapes = [];
      this.history = [];
      this.historyIndex = -1;
      if (this.activeInput) {
          this.activeInput.remove();
          this.activeInput = null;
      }

      this.image = img;
      this.resetView();
      // Reset tools state that might interfere
      this.isDragging = false;
      this.currentShape = null;
      
      this.saveState();
      this.render();
    };
    img.onerror = (e) => {
        console.error("Image load failed", e);
        alert("Failed to load image");
    };
    img.src = src;
  }
  
  public uploadImage(file: File) {
    const reader = new FileReader();
    reader.onload = (e) => {
        if(e.target?.result) {
            this.loadImage(e.target.result as string);
        }
    };
    reader.readAsDataURL(file);
  }

  private resize() {
    const parent = this.canvas.parentElement;
    if (parent) {
      this.canvas.width = parent.clientWidth;
      this.canvas.height = parent.clientHeight;
      this.render();
    }
  }
  
  private setupEvents() {
    window.addEventListener('resize', () => this.resize());
    
    this.canvas.addEventListener('mousedown', this.handleMouseDown.bind(this));
    this.canvas.addEventListener('mousemove', this.handleMouseMove.bind(this));
    this.canvas.addEventListener('mouseup', this.handleMouseUp.bind(this));
    this.canvas.addEventListener('mouseleave', this.handleMouseUp.bind(this));
    
    // Touch support
    this.canvas.addEventListener('touchstart', (e) => {
        e.preventDefault();
        const touch = e.touches[0];
        const mouseEvent = new MouseEvent('mousedown', {
            clientX: touch.clientX,
            clientY: touch.clientY
        });
        this.canvas.dispatchEvent(mouseEvent);
    }, { passive: false });
    
    this.canvas.addEventListener('touchmove', (e) => {
        e.preventDefault();
        const touch = e.touches[0];
        const mouseEvent = new MouseEvent('mousemove', {
            clientX: touch.clientX,
            clientY: touch.clientY
        });
        this.canvas.dispatchEvent(mouseEvent);
    }, { passive: false });

    this.canvas.addEventListener('touchend', (e) => {
        e.preventDefault();
        const mouseEvent = new MouseEvent('mouseup', {});
        this.canvas.dispatchEvent(mouseEvent);
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Shift') this.isShiftPressed = true;
    });
    window.addEventListener('keyup', (e) => {
      if (e.key === 'Shift') this.isShiftPressed = false;
    });
  }

  // --- Coordinate Systems ---
  
  // Transform screen coordinates (clientX, clientY) to Image World coordinates
  private getMousePos(e: MouseEvent): Point {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  }

  private screenToWorld(x: number, y: number): Point {
    // Inverse of the render transform
    // Center -> Pan -> Scale -> Rotate -> ImageCenter
    
    if (!this.image) return { x: 0, y: 0 };
    
    const cx = this.canvas.width / 2;
    const cy = this.canvas.height / 2;
    
    // 1. Untranslate Center & Pan
    let dx = x - cx - this.offsetX;
    let dy = y - cy - this.offsetY;
    
    // 2. Unscale
    dx /= this.scale;
    dy /= this.scale;
    
    // 3. Unrotate
    const cos = Math.cos(-this.rotation);
    const sin = Math.sin(-this.rotation);
    const rx = dx * cos - dy * sin;
    const ry = dx * sin + dy * cos;
    
    // 4. Untranslate Image Center
    return {
      x: rx + this.image.width / 2,
      y: ry + this.image.height / 2
    };
  }

  // --- Rendering ---

  private render() {
    // Safety: Reset transform to ensure we are drawing from identity
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);

    // Clear background
    this.ctx.fillStyle = '#121212'; // Dark bg
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    
    if (!this.image) return;

    this.ctx.save();
    try {
        // 1. Move to center of canvas
        this.ctx.translate(this.canvas.width / 2, this.canvas.height / 2);
        
        // 2. Apply Pan
        this.ctx.translate(this.offsetX, this.offsetY);
        
        // 3. Apply Scale
        this.ctx.scale(this.scale, this.scale);
        
        // 4. Apply Rotation
        this.ctx.rotate(this.rotation);
        
        // 5. Move to top-left of image (Centering the image at origin)
        this.ctx.translate(-this.image.width / 2, -this.image.height / 2);
        
        // Draw Image
        this.ctx.drawImage(this.image, 0, 0);
        
        // Draw Shapes
        this.shapes.forEach(shape => this.drawShape(shape));
        
        // Draw Current Shape (preview)
        if (this.currentShape) {
        this.drawShape(this.currentShape);
        }
    } finally {
        this.ctx.restore();
    }

    // Draw Selection Box for Zoom tool (Screen Space)
    if (this.currentTool === 'zoom-in' && this.isDragging && this.currentShape === null) {
       // Using isDragging to track selection box
       // Wait, I need to handle selection box separately from 'shapes' because it is screen space
       const mp = this.lastMouse;
       const sp = this.startMouse; // Start Screen Pos
       
       this.ctx.save();
       this.ctx.strokeStyle = '#00FFFF';
       this.ctx.lineWidth = 1;
       this.ctx.setLineDash([5, 5]);
       this.ctx.strokeRect(sp.x, sp.y, mp.x - sp.x, mp.y - sp.y);
       this.ctx.restore();
    }
  }

  private getWrappedLines(ctx: CanvasRenderingContext2D, text: string, maxWidth?: number): string[] {
    if (!maxWidth || maxWidth <= 0) {
        return text.split('\n');
    }
    
    const lines: string[] = [];
    const paragraphs = text.split('\n');
    
    for (const paragraph of paragraphs) {
        let line = '';
        for (let i = 0; i < paragraph.length; i++) {
            const char = paragraph[i];
            const testLine = line + char;
            const metrics = ctx.measureText(testLine);
            if (metrics.width > maxWidth && i > 0) {
                lines.push(line);
                line = char;
            } else {
                line = testLine;
            }
        }
        lines.push(line);
    }
    return lines;
  }

  private drawShape(shape: Shape) {
    this.ctx.save();
    this.ctx.strokeStyle = shape.color;
    this.ctx.fillStyle = shape.color;
    this.ctx.lineWidth = shape.strokeWidth;
    this.ctx.lineCap = 'round';
    this.ctx.lineJoin = 'round';
    
    switch (shape.type) {
      case 'brush':
        const brush = shape as BrushPath;
        if (brush.points.length < 2) break;
        this.ctx.lineCap = brush.lineCap || 'round';
        this.ctx.lineJoin = 'round';
        this.ctx.beginPath();
        this.ctx.moveTo(brush.points[0].x, brush.points[0].y);
        for (let i = 1; i < brush.points.length; i++) {
          this.ctx.lineTo(brush.points[i].x, brush.points[i].y);
        }
        this.ctx.stroke();
        break;
        
      case 'line':
        const line = shape as LineShape;
        this.ctx.beginPath();
        this.ctx.moveTo(line.start.x, line.start.y);
        this.ctx.lineTo(line.end.x, line.end.y);
        this.ctx.stroke();
        break;
        
      case 'rect':
        const rect = shape as RectShape;
        this.ctx.strokeRect(rect.x, rect.y, rect.width, rect.height);
        if (rect.fill) this.ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
        break;
        
      case 'ellipse':
        const ellipse = shape as EllipseShape;
        this.ctx.beginPath();
        this.ctx.ellipse(ellipse.cx, ellipse.cy, Math.abs(ellipse.rx), Math.abs(ellipse.ry), 0, 0, Math.PI * 2);
        this.ctx.stroke();
        if (ellipse.fill) this.ctx.fill();
        break;
        
      case 'text':
        const text = shape as TextShape;
        this.ctx.font = `${text.fontSize}px ${text.fontFamily || 'Arial'}`;
        this.ctx.textAlign = text.align || 'left';
        // Handle multiline text with wrapping
        const lines = this.getWrappedLines(this.ctx, text.text, text.maxWidth);
        const lineHeight = text.fontSize * 1.2;
        lines.forEach((line, index) => {
            this.ctx.fillText(line, text.x, text.y + index * lineHeight);
        });
        break;
    }
    
    this.ctx.restore();
  }

  // --- Interaction ---

  private handleMouseDown(e: MouseEvent) {
    if (!this.image) return;
    
    this.isDragging = true;
    const pos = this.getMousePos(e);
    this.startMouse = pos;
    this.lastMouse = pos;
    const worldPos = this.screenToWorld(pos.x, pos.y);
    
    if (this.currentTool === 'drag') {
      // Just dragging view
      return;
    }
    
    if (this.currentTool === 'text') {
        const hit = this.hitTest(worldPos);
        if (hit) {
            this.draggingShape = hit;
            if (hit.type === 'text') {
                const text = hit as TextShape;
                this.dragOffset = {
                    x: text.x - worldPos.x,
                    y: text.y - worldPos.y
                };
                this.isDraggingShape = true;
            }
        }
        return;
    }
    
    if (this.currentTool === 'brush') {
      this.currentShape = {
        id: Date.now().toString(),
        type: 'brush',
        color: this.currentColor,
        strokeWidth: this.currentLineWidth,
        lineCap: this.currentBrushCap,
        points: [worldPos]
      } as BrushPath;
    } else if (this.currentTool === 'line') {
      this.currentShape = {
        id: Date.now().toString(),
        type: 'line',
        color: this.currentColor,
        strokeWidth: this.currentLineWidth,
        start: worldPos,
        end: worldPos
      } as LineShape;
    } else if (this.currentTool === 'rect') {
      this.currentShape = {
        id: Date.now().toString(),
        type: 'rect',
        color: this.currentColor,
        strokeWidth: this.currentLineWidth,
        fill: this.isFilled,
        x: worldPos.x,
        y: worldPos.y,
        width: 0,
        height: 0
      } as RectShape;
    } else if (this.currentTool === 'circle') {
      this.currentShape = {
        id: Date.now().toString(),
        type: 'ellipse',
        color: this.currentColor,
        strokeWidth: this.currentLineWidth,
        fill: this.isFilled,
        cx: worldPos.x,
        cy: worldPos.y,
        rx: 0,
        ry: 0
      } as EllipseShape;
    } else if (this.currentTool === 'zoom-in') {
        // Selection zoom start - handled in render via isDragging
    }
  }

  private handleMouseMove(e: MouseEvent) {
    // Handle Shape Dragging
    if (this.isDraggingShape && this.draggingShape) {
        const pos = this.getMousePos(e);
        const worldPos = this.screenToWorld(pos.x, pos.y);
        
        if (this.draggingShape.type === 'text') {
            const text = this.draggingShape as TextShape;
            text.x = worldPos.x + this.dragOffset.x;
            text.y = worldPos.y + this.dragOffset.y;
            this.render();
        }
        return;
    }

    if (!this.isDragging) return;
    
    const pos = this.getMousePos(e);
    const worldPos = this.screenToWorld(pos.x, pos.y);
    
    if (this.currentTool === 'drag') {
      this.offsetX += pos.x - this.lastMouse.x;
      this.offsetY += pos.y - this.lastMouse.y;
      this.checkBoundaries();
    } else if (this.currentTool === 'brush' && this.currentShape) {
      (this.currentShape as BrushPath).points.push(worldPos);
    } else if (this.currentTool === 'line' && this.currentShape) {
      const line = this.currentShape as LineShape;
      line.end = worldPos;
      if (this.isShiftPressed) {
        // Snap to H/V/45
        const dx = line.end.x - line.start.x;
        const dy = line.end.y - line.start.y;
        const angle = Math.atan2(dy, dx);
        const dist = Math.sqrt(dx*dx + dy*dy);
        const snapAngle = Math.round(angle / (Math.PI/4)) * (Math.PI/4);
        line.end = {
            x: line.start.x + Math.cos(snapAngle) * dist,
            y: line.start.y + Math.sin(snapAngle) * dist
        };
      }
    } else if (this.currentTool === 'rect' && this.currentShape) {
      const rect = this.currentShape as RectShape;
      let w = worldPos.x - rect.x;
      let h = worldPos.y - rect.y;
      if (this.isShiftPressed) {
        const s = Math.max(Math.abs(w), Math.abs(h));
        w = w < 0 ? -s : s;
        h = h < 0 ? -s : s;
      }
      rect.width = w;
      rect.height = h;
    } else if (this.currentTool === 'circle' && this.currentShape) {
      const ellipse = this.currentShape as EllipseShape;
      let rx = worldPos.x - ellipse.cx;
      let ry = worldPos.y - ellipse.cy;
      
      if (this.isShiftPressed) {
          // Force Circle
          const r = Math.max(Math.abs(rx), Math.abs(ry));
          rx = rx < 0 ? -r : r;
          ry = ry < 0 ? -r : r;
      }
      
      ellipse.rx = rx;
      ellipse.ry = ry;
    }
    
    this.lastMouse = pos;
    this.render();
  }

  private handleMouseUp(e: MouseEvent) {
    if (this.isDraggingShape) {
        this.isDraggingShape = false;
        
        // Check if it was a click (small movement)
        const pos = this.getMousePos(e);
        const dist = Math.sqrt(
            Math.pow(pos.x - this.startMouse.x, 2) + 
            Math.pow(pos.y - this.startMouse.y, 2)
        );
        
        if (dist < 5 && this.draggingShape) {
            // It was a click -> Edit
             if (this.draggingShape.type === 'text') {
                 const textShape = this.draggingShape as TextShape;
                 const screenPos = this.worldToScreen(textShape.x, textShape.y);
                 
                 this.createTextInput(screenPos, textShape.text, (newText, maxWidth) => {
                    if (newText.trim()) {
                        textShape.text = newText;
                        if (maxWidth) textShape.maxWidth = maxWidth;
                    } else {
                        this.shapes = this.shapes.filter(s => s.id !== textShape.id);
                    }
                    this.saveState();
                    this.render();
                 });
             }
        } else {
            // It was a drag -> Save State
            this.saveState();
        }
        
        this.draggingShape = null;
        return;
    }

    if (!this.isDragging) return;
    this.isDragging = false;
    
    if (this.currentTool === 'text') {
        const pos = this.getMousePos(e);
        const dist = Math.sqrt(
            Math.pow(pos.x - this.startMouse.x, 2) + 
            Math.pow(pos.y - this.startMouse.y, 2)
        );
        
        if (dist < 5) {
             const worldPos = this.screenToWorld(pos.x, pos.y);
             this.addText(worldPos);
        }
        return;
    }
    
    // Handle Zoom Selection
    if (this.currentTool === 'zoom-in' && !this.currentShape) {
        const pos = this.getMousePos(e);
        const dx = Math.abs(pos.x - this.startMouse.x);
        const dy = Math.abs(pos.y - this.startMouse.y);
        
        if (dx > 10 && dy > 10) { // Valid selection
            // Calculate center of selection in Screen Space
            const selCx = (this.startMouse.x + pos.x) / 2;
            const selCy = (this.startMouse.y + pos.y) / 2;
            
            // Calculate scale factor needed
            // We want selection box to fill the canvas
            const scaleX = this.canvas.width / dx;
            const scaleY = this.canvas.height / dy;
            const newZoom = Math.min(scaleX, scaleY);
            
            // Apply new zoom relative to current
            // Logic:
            // 1. Zoom in
            // 2. Pan to center the selection
            
            // This is complex math.
            // Simpler approach: Just center on the point and zoom in fixed amount? 
            // Requirement: "Selected area should automatically center and fill editing area"
            
            // 1. Convert Selection Center to World
            const worldCenter = this.screenToWorld(selCx, selCy);
            
            // 2. Update Scale
            this.scale *= newZoom;
            
            // 3. Update Offset to center WorldCenter
            // Center of Canvas -> WorldCenter should be at (0,0) relative to center if we subtract offsets
            // New OffsetX = - (WorldCenter relative to image center) * scale ?
            
            // Let's reset offset to 0 and calculate what it should be
            // Target: World point (wx, wy) should be at Screen center (cx, cy)
            // ScreenX = (WorldX - ImgCenterX) * Scale + OffsetX + CanvasCenterX
            // CanvasCenterX = (WorldX - ImgCenterX) * Scale + OffsetX + CanvasCenterX
            // 0 = (WorldX - ImgCenterX) * Scale + OffsetX
            // OffsetX = -(WorldX - ImgCenterX) * Scale
            
            // Need to account for Rotation
            // Rotated Point = Rotate(WorldPoint - ImgCenter)
            // OffsetX = -RotatedPoint.x * Scale
            
            const wx = worldCenter.x - this.image!.width/2;
            const wy = worldCenter.y - this.image!.height/2;
            
            const cos = Math.cos(this.rotation);
            const sin = Math.sin(this.rotation);
            const rx = wx * cos - wy * sin;
            const ry = wx * sin + wy * cos;
            
            this.offsetX = -rx * this.scale;
            this.offsetY = -ry * this.scale;
            
            this.render();
            return;
        } else {
            // Just a click -> Zoom In 1.2x
             this.zoom(1.2);
             return;
        }
    }
    

    
    if (this.currentShape) {
      this.shapes.push(this.currentShape);
      this.currentShape = null;
      this.saveState();
      this.render();
    }
  }

  // --- Features ---
  
  public setTool(tool: string) {
    this.currentTool = tool;
  }
  
  public setColor(color: string) {
    this.currentColor = color;
    if (this.activeInput) {
        this.activeInput.style.color = color;
    }
  }
  
  public setLineWidth(width: number) {
    this.currentLineWidth = width;
  }
  
  public setFill(filled: boolean) {
    this.isFilled = filled;
  }

  public setBrushCap(cap: 'round' | 'square') {
    this.currentBrushCap = cap;
  }
  
  public setFontSize(size: number) {
    this.currentFontSize = size;
  }
  
  public setFontFamily(family: string) {
    this.currentFontFamily = family;
  }
  
  public setTextAlign(align: 'left' | 'center' | 'right') {
    this.currentTextAlign = align;
  }

  public zoom(factor: number) {
    const newScale = this.scale * factor;
    // Min 20%
    if (newScale < 0.2) return;
    this.scale = newScale;
    this.render();
  }
  
  public rotate(angleRad: number) {
    this.rotation += angleRad;
    this.render();
  }
  
  public resetView() {
    this.scale = 1;
    this.rotation = 0;
    this.offsetX = 0;
    this.offsetY = 0;
    this.render();
  }
 
  public clearAll() {
    this.shapes = [];
    this.saveState();
    this.render();
  }
 
  public clearImage() {
    this.image = null;
    this.shapes = [];
    this.resetView();
  }
  
  public checkBoundaries() {
    // "Prevent image from moving out of editing area"
    if (!this.image) return;
    
    // Limit OffsetX and OffsetY so the image is never completely lost
    const limitX = Math.max(this.canvas.width, this.image.width * this.scale);
    const limitY = Math.max(this.canvas.height, this.image.height * this.scale);
    
    if (this.offsetX > limitX) this.offsetX = limitX;
    if (this.offsetX < -limitX) this.offsetX = -limitX;
    if (this.offsetY > limitY) this.offsetY = limitY;
    if (this.offsetY < -limitY) this.offsetY = -limitY;
  }

  private worldToScreen(x: number, y: number): Point {
    if (!this.image) return { x: 0, y: 0 };
    const cx = this.canvas.width / 2;
    const cy = this.canvas.height / 2;
    // 1. Center Image
    const wx = x - this.image.width / 2;
    const wy = y - this.image.height / 2;
    // 2. Rotate
    const cos = Math.cos(this.rotation);
    const sin = Math.sin(this.rotation);
    const rx = wx * cos - wy * sin;
    const ry = wx * sin + wy * cos;
    // 3. Scale & Pan
    return {
      x: rx * this.scale + this.offsetX + cx,
      y: ry * this.scale + this.offsetY + cy
    };
  }

  private hitTest(pos: Point): Shape | null {
      for (let i = this.shapes.length - 1; i >= 0; i--) {
          const shape = this.shapes[i];
          if (shape.type === 'text') {
              const text = shape as TextShape;
              this.ctx.font = `${text.fontSize}px ${text.fontFamily || 'Arial'}`;
              
              const lines = this.getWrappedLines(this.ctx, text.text, text.maxWidth);
              let maxWidth = 0;
              lines.forEach(line => {
                  const m = this.ctx.measureText(line);
                  if (m.width > maxWidth) maxWidth = m.width;
              });
              
              const lineHeight = text.fontSize * 1.2;
              
              let x = text.x;
              const y = text.y;
              
              if (text.align === 'center') x -= maxWidth / 2;
              if (text.align === 'right') x -= maxWidth;
              
              const top = y - text.fontSize;
              const bottom = y + (lines.length - 1) * lineHeight + text.fontSize * 0.5;
              
              if (pos.x >= x && pos.x <= x + maxWidth &&
                  pos.y >= top && pos.y <= bottom) {
                  return shape;
              }
          }
      }
      return null;
  }

  private createTextInput(screenPos: Point, initialText: string, onComplete: (text: string, maxWidth?: number) => void) {
      if (this.activeInput) {
          this.activeInput.blur();
      }

      const input = document.createElement('textarea');
      this.activeInput = input;
      input.value = initialText;
      input.style.position = 'absolute';
      
      const fontSize = this.currentFontSize * this.scale;
      
      input.style.fontSize = `${fontSize}px`;
      input.style.fontFamily = this.currentFontFamily;
      input.style.color = this.currentColor;
      input.style.background = 'rgba(0,0,0,0.6)';
      input.style.border = '1px dashed #fff';
      input.style.zIndex = '1000';
      input.style.padding = '4px';
      input.style.margin = '0';
      input.style.minWidth = '100px';
      input.style.minHeight = '1.5em';
      input.style.overflow = 'hidden';
      input.style.resize = 'both';
      input.style.outline = 'none';
      input.style.whiteSpace = 'pre-wrap';
      input.style.wordBreak = 'break-all';
      
      const rect = this.canvas.getBoundingClientRect();
      const left = rect.left + screenPos.x;
      const top = rect.top + screenPos.y - fontSize;
      
      input.style.left = `${left}px`;
      input.style.top = `${top}px`;
      
      const availableWidth = rect.width - screenPos.x - 20;
      let maxW = 0;
      if (availableWidth > 50) {
          input.style.maxWidth = `${availableWidth}px`;
          maxW = availableWidth;
      }
      
      document.body.appendChild(input);
      
      const adjustHeight = () => {
          input.style.height = 'auto';
          input.style.height = input.scrollHeight + 'px';
      };
      input.addEventListener('input', adjustHeight);
      setTimeout(adjustHeight, 0);

      input.focus();
      
      let completed = false;
      const finish = () => {
          if (completed) return;
          completed = true;
          const val = input.value;
          input.remove();
          this.activeInput = null;
          
          let worldMaxW: number | undefined = undefined;
          if (maxW > 0) {
              worldMaxW = maxW / this.scale;
          }
          
          onComplete(val, worldMaxW);
      };
      
      input.addEventListener('blur', finish);
      input.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' && e.ctrlKey) {
              e.preventDefault();
              finish();
          }
          e.stopPropagation();
      });
      input.addEventListener('mousedown', e => e.stopPropagation());
  }

  private addText(pos: Point) {
    // Check hit test
    const hit = this.hitTest(pos);
    
    if (hit) {
        // Edit existing
        const textShape = hit as TextShape;
        const screenPos = this.worldToScreen(textShape.x, textShape.y);
        
        this.createTextInput(screenPos, textShape.text, (newText, maxWidth) => {
            if (newText.trim()) {
                textShape.text = newText;
                if (maxWidth) textShape.maxWidth = maxWidth;
            } else {
                this.shapes = this.shapes.filter(s => s.id !== textShape.id);
            }
            this.saveState();
            this.render();
        });
    } else {
        // Create new
        const screenPos = this.worldToScreen(pos.x, pos.y);
        this.createTextInput(screenPos, '', (text, maxWidth) => {
            if (text.trim()) {
                const shape: TextShape = {
                    id: Date.now().toString(),
                    type: 'text',
                    x: pos.x,
                    y: pos.y,
                    text: text,
                    color: this.currentColor,
                    fontSize: this.currentFontSize,
                    fontFamily: this.currentFontFamily,
                    align: this.currentTextAlign,
                    strokeWidth: 1,
                    maxWidth: maxWidth
                };
                this.shapes.push(shape);
                this.saveState();
                this.render();
            }
        });
    }
  }
  
  // --- History ---
  
  private saveState() {
    // Remove future history if we were in middle
    if (this.historyIndex < this.history.length - 1) {
        this.history = this.history.slice(0, this.historyIndex + 1);
    }
    
    const state = JSON.stringify({
        shapes: this.shapes,
        // Optional: save view state too if desired? Requirement says "Undo edit operation", usually means content.
    });
    
    this.history.push(state);
    this.historyIndex++;
    
    // Limit to 20 steps (Requirement says at least 10)
    if (this.history.length > 20) {
        this.history.shift();
        this.historyIndex--;
    }
  }
  
  public undo() {
    if (this.historyIndex > 0) {
        this.historyIndex--;
        this.restoreState(this.history[this.historyIndex]);
    }
  }
  
  public redo() {
    if (this.historyIndex < this.history.length - 1) {
        this.historyIndex++;
        this.restoreState(this.history[this.historyIndex]);
    }
  }
  
  public original() {
    this.shapes = [];
    this.resetView();
    // Don't overwrite history, just clear current state?
    // "Click to view original... Click again to restore"
    // This implies a toggle.
    // I'll implement this in the UI layer calling a toggle method, 
    // or just clear shapes temporarily.
    // Let's just clear shapes for now, and if user Undoes, they get it back.
    this.render();
  }
  
  private restoreState(json: string) {
    try {
        const state = JSON.parse(json);
        this.shapes = state.shapes;
        this.render();
    } catch (e) {
        console.error("Failed to restore state", e);
    }
  }
  
  // --- Toggle Original ---
  private tempShapes: Shape[] | null = null;
  
  public toggleOriginal() {
    if (this.tempShapes) {
      // Restore
      this.shapes = this.tempShapes;
      this.tempShapes = null;
    } else {
      // Show Original
      this.tempShapes = this.shapes;
      this.shapes = [];
    }
    this.render();
  }
  
  // --- Export ---
  
  public saveImage() {
    if (!this.image) return;
    
    // Create a temporary canvas of image size
    const tempCanvas = document.createElement('canvas');
    
    // Determine bounds if rotation is involved
    // To keep it simple: Save the image in its original resolution, but with edits applied
    // If rotation is applied, the output image dimensions change.
    
    // Check rotation quadrant
    const rot = Math.round(this.rotation / (Math.PI/2)) % 4;
    const isVertical = Math.abs(rot) % 2 === 1;
    
    tempCanvas.width = isVertical ? this.image.height : this.image.width;
    tempCanvas.height = isVertical ? this.image.width : this.image.height;
    
    const tCtx = tempCanvas.getContext('2d')!;
    
    // Transform to center
    tCtx.translate(tempCanvas.width/2, tempCanvas.height/2);
    tCtx.rotate(this.rotation);
    tCtx.translate(-this.image.width/2, -this.image.height/2);
    
    // Draw Image
    tCtx.drawImage(this.image, 0, 0);
    
    // Draw Shapes
    // Shapes are in "Image Space" (relative to original image top-left)
    // So they should draw correctly on top
    this.shapes.forEach(shape => {
       // We need to use the same drawing logic but with tCtx
       // I should refactor drawShape to take context as arg
       this.drawShapeOnContext(tCtx, shape);
    });
    
    // Download
    const link = document.createElement('a');
    link.download = 'edited-image.png';
    link.href = tempCanvas.toDataURL('image/png', 0.9);
    link.click();
  }
  
  private drawShapeOnContext(ctx: CanvasRenderingContext2D, shape: Shape) {
      // Copy paste drawShape logic or refactor
      // For simplicity in this file, I'll duplicate the switch or bind
      // Better: refactor drawShape to use a passed ctx
      const oldCtx = this.ctx;
      this.ctx = ctx;
      this.drawShape(shape);
      this.ctx = oldCtx;
  }
}
