import './style.css'
import { Editor } from './editor/Editor'

document.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('canvas') as HTMLCanvasElement;
  const editor = new Editor(canvas);
  
  // File Upload
  const uploadOverlay = document.getElementById('upload-overlay')!;
  const fileInput = document.getElementById('file-input') as HTMLInputElement;
  const uploadBox = document.querySelector('.upload-box') as HTMLDivElement;
  
  // Drag & Drop
  uploadBox.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadBox.style.background = 'rgba(52, 152, 219, 0.4)';
  });
  
  uploadBox.addEventListener('dragleave', (e) => {
    e.preventDefault();
    uploadBox.style.background = 'rgba(52, 152, 219, 0.1)';
  });
  
  uploadBox.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadBox.style.background = 'rgba(52, 152, 219, 0.1)';
    if (e.dataTransfer?.files?.length) {
      handleFile(e.dataTransfer.files[0]);
    }
  });
  
  uploadBox.addEventListener('click', () => fileInput.click());
  
  fileInput.addEventListener('change', () => {
    if (fileInput.files?.length) {
      handleFile(fileInput.files[0]);
    }
  });
  
  function handleFile(file: File) {
    if (file.type.startsWith('image/')) {
      editor.uploadImage(file);
      uploadOverlay.classList.add('hidden');
      // Reset file input value to allow re-uploading the same file
      fileInput.value = '';
    } else {
      alert('请上传图片文件');
      fileInput.value = '';
    }
  }
  
  // Tools
  const toolBtns = document.querySelectorAll('.tool-btn');
  // const toolInfo = document.getElementById('current-tool-info')!;
  
  toolBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const tool = (btn as HTMLElement).dataset.tool;
      if (!tool) return;
      
      // Handle Actions vs Tools
      // const actions = ['undo', 'redo', 'original', 'rotate-right', 'rotate-left', 'zoom-in', 'zoom-out', 'reset-view', 'clear-all', 'reupload'];
      // Requirement: "Zoom In button: Click to zoom 1.2x; Support box selection" -> It's a tool.
      // Requirement: "Rotate: Click to rotate" -> Action.
      
      if (tool === 'undo') editor.undo();
      else if (tool === 'redo') editor.redo();
      else if (tool === 'original') editor.toggleOriginal();
      else if (tool === 'rotate-right') editor.rotate(Math.PI / 2);
      else if (tool === 'rotate-left') editor.rotate(-Math.PI / 2);
      else if (tool === 'zoom-out') editor.zoom(0.8);
      else if (tool === 'zoom-in') { 
        editor.zoom(1.2); 
        setActiveTool(tool);
        editor.setTool(tool);
        renderToolOptions(tool);
      }
      else if (tool === 'reset-view') editor.resetView();
      else if (tool === 'clear-all') editor.clearAll();
      else if (tool === 'reupload') { 
        editor.clearImage(); 
        uploadOverlay.classList.remove('hidden');
      }
      else if (tool === 'save') editor.saveImage(); // wait, save logic needs to be added
      else {
        // Switch Tool
      setActiveTool(tool);
      editor.setTool(tool);
      renderToolOptions(tool);
      }
    });
  });
  
  // Tool Options Renderer
  const toolOptionsContainer = document.getElementById('tool-options')!;
  
  function renderToolOptions(tool: string) {
    toolOptionsContainer.innerHTML = '';
    
    // Width Slider (Brush, Line, Rect, Circle)
    if (['brush', 'line', 'rect', 'circle'].includes(tool)) {
        const wrapper = document.createElement('div');
        wrapper.className = 'option-group';
        
        const label = document.createElement('span');
        label.className = 'option-label';
        label.textContent = '粗细: 5px';
        
        const slider = document.createElement('input');
        slider.className = 'option-slider';
        slider.type = 'range';
        slider.min = '1';
        slider.max = '20';
        slider.value = '5';
        
        slider.addEventListener('input', () => {
            const val = parseInt(slider.value);
            label.textContent = `粗细: ${val}px`;
            editor.setLineWidth(val);
        });
        
        wrapper.appendChild(label);
        wrapper.appendChild(slider);
        toolOptionsContainer.appendChild(wrapper);
    }
    
    // Fill Checkbox (Rect, Circle)
    if (['rect', 'circle'].includes(tool)) {
        const wrapper = document.createElement('div');
        wrapper.className = 'option-group';
        
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.id = 'fill-option';
        checkbox.className = 'option-checkbox';
        
        const label = document.createElement('label');
        label.htmlFor = 'fill-option';
        label.className = 'option-label';
        label.textContent = '填充';
        
        checkbox.addEventListener('change', () => {
            editor.setFill(checkbox.checked);
        });
        
        wrapper.appendChild(checkbox);
        wrapper.appendChild(label);
        toolOptionsContainer.appendChild(wrapper);
    }

    // Brush Shape (Brush only)
    if (tool === 'brush') {
        const wrapper = document.createElement('div');
        wrapper.className = 'option-group';
        
        const select = document.createElement('select');
        select.className = 'option-select';
        const opt1 = document.createElement('option');
        opt1.value = 'round';
        opt1.textContent = '圆形';
        const opt2 = document.createElement('option');
        opt2.value = 'square';
        opt2.textContent = '方形';
        
        select.appendChild(opt1);
        select.appendChild(opt2);
        
        select.addEventListener('change', () => {
             editor.setBrushCap(select.value as any);
        });
        
        wrapper.appendChild(select);
        toolOptionsContainer.appendChild(wrapper);
    }

    // Text Options
    if (tool === 'text') {
        const wrapper = document.createElement('div');
        wrapper.className = 'option-group';

        // Font Size
        const sizeLabel = document.createElement('span');
        sizeLabel.className = 'option-label';
        sizeLabel.textContent = '大小: 24';
        const sizeInput = document.createElement('input');
        sizeInput.className = 'option-slider';
        sizeInput.type = 'range';
        sizeInput.min = '12';
        sizeInput.max = '72';
        sizeInput.value = '24';
        
        sizeInput.addEventListener('input', () => {
            sizeLabel.textContent = `大小: ${sizeInput.value}`;
            editor.setFontSize(parseInt(sizeInput.value));
        });
        
        wrapper.appendChild(sizeLabel);
        wrapper.appendChild(sizeInput);
        toolOptionsContainer.appendChild(wrapper);
        
        const wrapper2 = document.createElement('div');
        wrapper2.className = 'option-group';

        // Font Family
        const familySelect = document.createElement('select');
        familySelect.className = 'option-select';
        ['Arial', 'Verdana', 'Times New Roman', 'Microsoft YaHei'].forEach(f => {
            const opt = document.createElement('option');
            opt.value = f;
            opt.textContent = f;
            familySelect.appendChild(opt);
        });
        familySelect.addEventListener('change', () => editor.setFontFamily(familySelect.value));
        wrapper2.appendChild(familySelect);
        
        // Alignment
        const alignSelect = document.createElement('select');
        alignSelect.className = 'option-select';
        const aligns = {
            'left': '左对齐',
            'center': '居中',
            'right': '右对齐'
        };
        Object.entries(aligns).forEach(([key, val]) => {
            const opt = document.createElement('option');
            opt.value = key;
            opt.textContent = val;
            alignSelect.appendChild(opt);
        });
        alignSelect.addEventListener('change', () => editor.setTextAlign(alignSelect.value as any));
        wrapper2.appendChild(alignSelect);
        
        toolOptionsContainer.appendChild(wrapper2);
    }
    
    // Default info if empty
    if (toolOptionsContainer.innerHTML === '') {
         const span = document.createElement('span');
         span.textContent = `${tool} active`;
         toolOptionsContainer.appendChild(span);
    }
  }

  // Handle Save (Button has no data-tool but class action-save, oh wait I added data-tool="save" in HTML?)
  // Let's check HTML. I didn't add data-tool="save" to the save button, I added id="save-btn".
  const saveBtn = document.getElementById('save-btn');
  saveBtn?.addEventListener('click', () => {
     editor.saveImage();
  });

  function setActiveTool(tool: string) {
    toolBtns.forEach(b => b.classList.remove('active'));
    const btn = document.querySelector(`.tool-btn[data-tool="${tool}"]`);
    if (btn) btn.classList.add('active');
    
    // Update Canvas Cursor
    const canvas = document.getElementById('canvas') as HTMLElement;
    canvas.classList.remove('cursor-grab', 'cursor-grabbing');
    
    if (tool === 'drag') {
        canvas.classList.add('cursor-grab');
    }
  }
  
  // Add global mouse events for grabbing cursor state
  canvas.addEventListener('mousedown', () => {
      if (document.querySelector('.tool-btn[data-tool="drag"]')?.classList.contains('active')) {
          canvas.classList.add('cursor-grabbing');
          canvas.classList.remove('cursor-grab');
      }
  });
  
  window.addEventListener('mouseup', () => {
      if (document.querySelector('.tool-btn[data-tool="drag"]')?.classList.contains('active')) {
          canvas.classList.remove('cursor-grabbing');
          canvas.classList.add('cursor-grab');
      }
  });
  
  // Colors
  const colorBtns = document.querySelectorAll('.color-btn');
  colorBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      colorBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const color = (btn as HTMLElement).dataset.color;
      if (color) editor.setColor(color);
    });
  });
  
  // Default active
  setActiveTool('drag');
});
