(function () {
  'use strict';
  const MAX_SHEETS = 10;
  const MAX_COMPONENTS = 250;
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const slugify = value => String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 130);
  const gapBetween = (a, b) => {
    const dx = Math.max(0, a.left - b.right, b.left - a.right);
    const dy = Math.max(0, a.top - b.bottom, b.top - a.bottom);
    return Math.hypot(dx, dy);
  };

  function isJpegSignature(bytes) {
    return bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  }
  async function removeJpegBackground(image) {
    const width = image.naturalWidth, height = image.naturalHeight;
    const maxSide = 2400;
    const scale = Math.min(1, maxSide / Math.max(width, height));
    const analysisWidth = Math.max(1, Math.round(width * scale));
    const analysisHeight = Math.max(1, Math.round(height * scale));
    const analysisCanvas = document.createElement('canvas');
    analysisCanvas.width = analysisWidth; analysisCanvas.height = analysisHeight;
    const analysisCtx = analysisCanvas.getContext('2d', { willReadFrequently: true });
    if (!analysisCtx) throw new Error('El navegador no pudo preparar la hoja JPG. Intenta cerrar otras pestañas y vuelve a procesarla.');
    analysisCtx.drawImage(image, 0, 0, analysisWidth, analysisHeight);
    const frame = analysisCtx.getImageData(0, 0, analysisWidth, analysisHeight);
    const pixels = frame.data;
    const sample = (x, y) => {
      const p = (y * analysisWidth + x) * 4;
      return [pixels[p], pixels[p + 1], pixels[p + 2]];
    };
    const corners = [sample(0,0), sample(analysisWidth-1,0), sample(0,analysisHeight-1), sample(analysisWidth-1,analysisHeight-1)];
    const bg = [0,1,2].map(k => Math.round(corners.reduce((sum,c) => sum+c[k],0)/4));
    const cornerSpread = Math.max(...corners.map(c => Math.max(...c.map((v,k)=>Math.abs(v-bg[k])))));
    if (Math.min(...bg) < 190 || cornerSpread > 42) throw new Error('El JPG no parece tener un fondo claro y uniforme en las esquinas. No lo procesé para evitar borrar partes de tus stickers.');
    const total = analysisWidth * analysisHeight;
    const seen = new Uint8Array(total);
    const queue = new Int32Array(total);
    const eligible = pos => {
      const p = pos * 4, r = pixels[p], g = pixels[p+1], b = pixels[p+2];
      return Math.min(r,g,b) >= 178 && Math.max(Math.abs(r-bg[0]),Math.abs(g-bg[1]),Math.abs(b-bg[2])) <= 72;
    };
    let head = 0, tail = 0;
    const add = pos => { if (!seen[pos] && eligible(pos)) { seen[pos]=1; queue[tail++]=pos; } };
    for (let x=0;x<analysisWidth;x++) { add(x); add((analysisHeight-1)*analysisWidth+x); }
    for (let y=1;y<analysisHeight-1;y++) { add(y*analysisWidth); add(y*analysisWidth+analysisWidth-1); }
    while (head < tail) {
      const pos=queue[head++], x=pos%analysisWidth, y=(pos/analysisWidth)|0;
      if (x>0) add(pos-1);
      if (x<analysisWidth-1) add(pos+1);
      if (y>0) add(pos-analysisWidth);
      if (y<analysisHeight-1) add(pos+analysisWidth);
    }
    if (tail < total * 0.005) throw new Error('No se pudo confirmar un fondo claro conectado a los bordes. No se modificó la hoja.');
    const mask = analysisCtx.createImageData(analysisWidth, analysisHeight);
    for (let i=0;i<tail;i++) {
      const pos=queue[i], p=pos*4;
      const distance=Math.max(Math.abs(pixels[p]-bg[0]),Math.abs(pixels[p+1]-bg[1]),Math.abs(pixels[p+2]-bg[2]));
      mask.data[p]=255; mask.data[p+1]=255; mask.data[p+2]=255;
      mask.data[p+3]=Math.round(255 * (1 - Math.min(1, Math.max(0, distance-34)/38)));
    }
    const maskCanvas=document.createElement('canvas');
    maskCanvas.width=analysisWidth; maskCanvas.height=analysisHeight;
    const maskCtx=maskCanvas.getContext('2d');
    if (!maskCtx) throw new Error('El navegador no pudo preparar la máscara de transparencia.');
    maskCtx.putImageData(mask,0,0);
    const outputCanvas=document.createElement('canvas');
    outputCanvas.width=width; outputCanvas.height=height;
    const outputCtx=outputCanvas.getContext('2d');
    if (!outputCtx) throw new Error('El navegador no pudo crear el PNG transparente. Cierra otras pestañas e inténtalo de nuevo.');
    try {
      outputCtx.drawImage(image,0,0);
      outputCtx.globalCompositeOperation='destination-out';
      outputCtx.drawImage(maskCanvas,0,0,width,height);
      outputCtx.globalCompositeOperation='source-over';
    } catch (error) {
      throw new Error('El navegador no pudo procesar esta resolución en este momento. No hay un límite fijo de dimensiones: libera memoria o procesa la hoja cuando el dispositivo tenga más recursos.');
    }
    const blob=await new Promise(resolve=>outputCanvas.toBlob(resolve,'image/png'));
    if (!blob) throw new Error('El navegador no pudo exportar el JPG como PNG transparente. Inténtalo de nuevo con más memoria disponible.');
    const url=URL.createObjectURL(blob), processed=new Image();
    processed.src=url;
    await processed.decode();
    return {url,image:processed};
  }

  function detectComponents(image, mergeGap) {
    const maxSide = 1600;
    const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
    const width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = Math.max(1, Math.round(image.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(image, 0, 0, width, height);
    const pixels = ctx.getImageData(0, 0, width, height).data;
    const total = width * height;
    const seen = new Uint8Array(total);
    const queue = new Int32Array(total);
    const boxes = [];
    const threshold = 16;
    for (let start = 0; start < total; start++) {
      if (seen[start] || pixels[start * 4 + 3] <= threshold) continue;
      let head = 0, tail = 0, area = 0;
      let left = width, top = height, right = 0, bottom = 0;
      seen[start] = 1;
      queue[tail++] = start;
      while (head < tail) {
        const pos = queue[head++];
        const x = pos % width, y = (pos / width) | 0;
        area++;
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
        for (let oy = -1; oy <= 1; oy++) {
          const ny = y + oy;
          if (ny < 0 || ny >= height) continue;
          for (let ox = -1; ox <= 1; ox++) {
            if (!ox && !oy) continue;
            const nx = x + ox;
            if (nx < 0 || nx >= width) continue;
            const next = ny * width + nx;
            if (!seen[next] && pixels[next * 4 + 3] > threshold) {
              seen[next] = 1;
              queue[tail++] = next;
            }
          }
        }
      }
      if (area >= 18) boxes.push({ left, top, right, bottom, area });
    }
    if (boxes.length > MAX_COMPONENTS) throw new Error('Se detectaron más de 250 piezas. Reduce la distancia de unión o divide la hoja en dos.');
    const parent = boxes.map((_, i) => i);
    const find = x => parent[x] === x ? x : (parent[x] = find(parent[x]));
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        if (gapBetween(boxes[i], boxes[j]) <= mergeGap) {
          const a = find(i), b = find(j);
          if (a !== b) parent[b] = a;
        }
      }
    }
    const merged = new Map();
    boxes.forEach((box, i) => {
      const key = find(i);
      const current = merged.get(key);
      if (!current) merged.set(key, { ...box });
      else {
        current.left = Math.min(current.left, box.left);
        current.top = Math.min(current.top, box.top);
        current.right = Math.max(current.right, box.right);
        current.bottom = Math.max(current.bottom, box.bottom);
        current.area += box.area;
      }
    });
    return {
      width: image.naturalWidth,
      height: image.naturalHeight,
      scaleX: image.naturalWidth / width,
      scaleY: image.naturalHeight / height,
      boxes: Array.from(merged.values()).sort((a, b) => a.top - b.top || a.left - b.left)
    };
  }
  function mount(options) {
    const { container, apiUrl, apiKey, collectionSelect, categorySelect, onImported } = options;
    const panel = document.createElement('section');
    panel.className = 'panel';
    panel.style.cssText = 'padding:18px;border-radius:20px;border:1px solid #e5e0d9;background:#fff';
    panel.append(el('div', 'eyebrow', 'NEW · AUTOMATIC CUTTING'), el('h2', '', 'Sticker Sheet Splitter'));
    panel.append(el('p', 'muted', 'Sube hojas PNG transparentes o JPG con fondo blanco uniforme. Los JPG se convierten a PNG transparente antes de detectar y separar los diseños. Revisa siempre los recortes antes de guardarlos en la biblioteca privada.'));
    const input = el('input');
    input.type = 'file';
    input.accept = 'image/png,.png,image/jpeg,.jpg,.jpeg';
    input.multiple = true;
    input.setAttribute('aria-label', 'Seleccionar hojas de stickers PNG o JPG');
    const label = el('label', '', 'Hojas PNG o JPG (selección múltiple)');
    label.append(input);
    panel.append(label);
    const controls = el('div');
    controls.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin:12px 0';
    const mergeWrap = el('label', '', 'Unir piezas cercanas');
    const merge = el('select');
    [['0','No unir'],['3','Muy poco'],['6','Normal'],['10','Más unión']].forEach(([v,t]) => { const o = el('option','',t); o.value = v; merge.append(o); });
    merge.value = '6';
    mergeWrap.append(merge);
    const padWrap = el('label', '', 'Margen alrededor del sticker');
    const padding = el('input');
    padding.type = 'range'; padding.min = '0'; padding.max = '80'; padding.step = '2'; padding.value = '20';
    const padValue = el('small','muted','20 px');
    padding.addEventListener('input', () => padValue.textContent = padding.value + ' px');
    padWrap.append(padding,padValue);
    controls.append(mergeWrap,padWrap);
    panel.append(controls);
    const categoryActions=el('div');
    categoryActions.style.cssText='display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:10px 0';
    const newCategoryButton=el('button','','＋ Nueva categoría');
    newCategoryButton.addEventListener('click',async()=>{
      if(typeof options.onCreateCategory!=='function')return;
      newCategoryButton.disabled=true;
      try{
        const created=await options.onCreateCategory();
        if(created){const option=el('option','',created.name_es||created.slug);option.value=created.slug;categorySelect.append(option);categorySelect.value=created.slug;progress.textContent='Categoría creada y seleccionada: '+(created.name_es||created.slug);progress.className='ok';}
      }catch(error){progress.textContent=error.message||'No se pudo crear la categoría.';progress.className='error';}
      finally{newCategoryButton.disabled=false;}
    });
    categoryActions.append(newCategoryButton);
    panel.append(categoryActions);
    const note = el('p','muted','Los diseños se detectan por sus píxeles visibles y se agrupan según la distancia elegida. Si dos stickers quedan unidos, baja “Unir piezas cercanas” y vuelve a detectar.');
    panel.append(note);
    const actions = el('div');
    actions.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin:12px 0';
    const detect = el('button','','Detectar stickers');
    detect.className = 'primary';
    const selectAll = el('button','','Seleccionar todos');
    const clear = el('button','','Limpiar hojas');
    actions.append(detect,selectAll,clear);
    panel.append(actions);
    const summary = el('p','muted','Todavía no hay hojas seleccionadas.');
    panel.append(summary);
    const previews = el('div');
    previews.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(165px,1fr));gap:12px;margin:12px 0';
    panel.append(previews);
    const importButton = el('button','','Importar stickers aprobados');
    importButton.className = 'primary';
    importButton.disabled = true;
    importButton.style.cssText = 'width:100%;min-height:48px';
    const progress = el('p','muted','');
    panel.append(importButton,progress);
    container.append(panel);
    let sheets = [], items = [], busy = false;
    const revoke = () => sheets.forEach(s => { if (s.url) URL.revokeObjectURL(s.url); });
    const refresh = () => {
      previews.replaceChildren();
      items.forEach((item, index) => {
        const card = el('article');
        card.style.cssText = 'border:1px solid #e5e0d9;border-radius:13px;background:#fff;overflow:hidden;min-width:0';
        const art = el('div');
        art.style.cssText = 'height:176px;display:grid;place-items:center;background-color:#f5f0eb;background-image:linear-gradient(45deg,#fff7 25%,transparent 25%),linear-gradient(-45deg,#fff7 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#fff7 75%),linear-gradient(-45deg,transparent 75%,#fff7 75%);background-size:16px 16px;background-position:0 0,0 8px,8px -8px,-8px 0';
        const thumb = document.createElement('canvas');
        thumb.width = 240; thumb.height = 180;
        const ctx = thumb.getContext('2d');
        const sheet = sheets[item.sheetIndex];
        const box = item.box;
        const pad = Number(padding.value);
        const x = Math.max(0, Math.floor(box.left * sheet.scaleX - pad));
        const y = Math.max(0, Math.floor(box.top * sheet.scaleY - pad));
        const right = Math.min(sheet.width, Math.ceil((box.right + 1) * sheet.scaleX + pad));
        const bottom = Math.min(sheet.height, Math.ceil((box.bottom + 1) * sheet.scaleY + pad));
        const w = right - x, h = bottom - y;
        const ratio = Math.min(220 / w, 160 / h);
        ctx.drawImage(sheet.image, x, y, w, h, (240 - w * ratio) / 2, (180 - h * ratio) / 2, w * ratio, h * ratio);
        art.append(thumb);
        const title = el('input');
        title.value = item.name;
        title.setAttribute('aria-label','Nombre del sticker ' + (index + 1));
        title.style.cssText = 'border:0;border-radius:0;padding:8px 7px;font-size:12px;font-weight:650';
        title.addEventListener('input', () => item.name = title.value);
        const footer = el('div');
        footer.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:6px;padding:0 8px 8px;font-size:11px';
        const checkLabel = el('label');
        checkLabel.style.cssText = 'display:flex;align-items:center;gap:5px;margin:0;font-size:11px';
        const check = el('input');
        check.type = 'checkbox'; check.checked = item.selected; check.style.width = 'auto';
        check.addEventListener('change', () => { item.selected = check.checked; updateSummary(); });
        checkLabel.append(check, document.createTextNode('Incluir'));
        const remove = el('button','','Quitar');
        remove.style.cssText = 'padding:5px 8px;font-size:11px';
        remove.addEventListener('click', () => { items.splice(index,1); refresh(); });
        footer.append(checkLabel,remove);
        card.append(art,title,footer);
        previews.append(card);
      });
      updateSummary();
    };
    const updateSummary = () => {
      const chosen = items.filter(x => x.selected).length;
      summary.textContent = items.length + ' recortes detectados · ' + chosen + ' seleccionados para importar.';
      importButton.disabled = !chosen || busy;
      selectAll.textContent = chosen === items.length && items.length ? 'Deseleccionar todos' : 'Seleccionar todos';
    };
    const reset = () => { revoke(); sheets = []; items = []; input.value = ''; previews.replaceChildren(); summary.textContent = 'Todavía no hay hojas seleccionadas.'; progress.textContent = ''; importButton.disabled = true; };
    input.addEventListener('change', async () => {
      const files = Array.from(input.files || []);
      reset();
      if (files.length > MAX_SHEETS) { progress.textContent = 'Para evitar agotar la memoria del navegador, procesa hasta ' + MAX_SHEETS + ' hojas por tanda.'; progress.className = 'error'; return; }
      if (!files.length) return;
      const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
      const invalidFiles = [];
      const formats = new Map();
      for (const file of files) {
        const signature = new Uint8Array(await file.slice(0, 8).arrayBuffer());
        const validPng = signature.length === 8 && signature[0] === 137 && signature[1] === 80 && signature[2] === 78 && signature[3] === 71 && signature[4] === 13 && signature[5] === 10 && signature[6] === 26 && signature[7] === 10;
        const validJpeg = isJpegSignature(signature);
        if (!validPng && !validJpeg) invalidFiles.push(file.name + (file.type ? ' (' + file.type + ')' : ''));
        else formats.set(file, validPng ? 'png' : 'jpeg');
      }
      if (invalidFiles.length) {
        progress.textContent = 'Estos archivos no son PNG ni JPG válidos: ' + invalidFiles.join(', ') + '. Selecciona el archivo de imagen original desde Archivos.';
        progress.className = 'error'; return;
      }
      sheets = files.map((file, index) => ({ file, format: formats.get(file), name: file.name.replace(/\.(png|jpe?g)$/i,'') || ('sticker-sheet-' + (index + 1)), index, url: URL.createObjectURL(file), image: null, boxes: [], width: 0, height: 0, scaleX: 1, scaleY: 1 }));
      const jpgCount = sheets.filter(sheet => sheet.format === 'jpeg').length;
      progress.textContent = files.length + ' hoja(s) listas (' + sheets.filter(sheet=>sheet.format==='png').length + ' PNG · ' + jpgCount + ' JPG; ' + (totalBytes / 1024 / 1024).toFixed(1) + ' MB). ' + (jpgCount ? 'Los JPG se procesarán para quitar el fondo claro conectado a los bordes. ' : '') + 'No hay un límite fijo de dimensiones o peso en el splitter; el navegador puede depender de la memoria disponible. Pulsa “Detectar stickers”.';
      progress.className = 'muted';
    });
    detect.addEventListener('click', async () => {
      if (busy || !sheets.length) return;
      busy = true; detect.disabled = true; importButton.disabled = true; items = [];
      try {
        for (const sheet of sheets) {
          let image = new Image();
          image.src = sheet.url;
          await image.decode();
          if (sheet.format === 'jpeg') {
            progress.textContent = 'Quitando el fondo del JPG: ' + sheet.name + '…';
            const processed = await removeJpegBackground(image);
            URL.revokeObjectURL(sheet.url);
            sheet.url = processed.url;
            image = processed.image;
            sheet.backgroundRemoved = true;
          }
          sheet.image = image;
          const result = detectComponents(image, Number(merge.value));
          sheet.width = result.width; sheet.height = result.height; sheet.scaleX = result.scaleX; sheet.scaleY = result.scaleY; sheet.boxes = result.boxes;
          result.boxes.forEach((box, i) => items.push({ sheetIndex: sheet.index, box, name: sheet.name.replace(/[_-]+/g,' ') + ' ' + String(i + 1).padStart(2,'0'), selected: true }));
        }
        if (!items.length) throw new Error('No se encontraron stickers visibles. Comprueba que la hoja tenga transparencia real o que el JPG tenga fondo blanco uniforme.');
        if (items.length > 250) throw new Error('Se detectaron más de 250 recortes. Divide la colección en varias hojas.');
        progress.textContent = 'Detección terminada. ' + (sheets.some(sheet=>sheet.backgroundRemoved) ? 'El fondo de los JPG se eliminó de forma automática. ' : '') + 'Revisa los nombres, desmarca o quita los recortes incorrectos y ajusta el margen si hace falta.';
        progress.className = 'ok';
        refresh();
      } catch (error) {
        items = []; refresh(); progress.textContent = error.message || 'No se pudieron detectar los stickers.'; progress.className = 'error';
      } finally { busy = false; detect.disabled = false; updateSummary(); }
    });
    padding.addEventListener('input', () => { if (items.length) refresh(); });
    selectAll.addEventListener('click', () => {
      const shouldSelect = items.some(x => !x.selected);
      items.forEach(x => x.selected = shouldSelect);
      refresh();
    });
    clear.addEventListener('click', reset);
    importButton.addEventListener('click', async () => {
      const chosen = items.filter(x => x.selected);
      if (!chosen.length || busy) return;
      if (!collectionSelect.value) { progress.textContent = 'Elige una colección o selecciona “Sin colección (no asignar)” antes de importar.'; progress.className = 'error'; return; }
      if (!categorySelect.value) { progress.textContent = 'Elige la categoría correcta antes de importar.'; progress.className = 'error'; return; }
      const sessionResult = await options.sb.auth.getSession();
      const session = sessionResult.data && sessionResult.data.session;
      if (sessionResult.error || !session) { progress.textContent = 'Tu sesión expiró. Vuelve a entrar al Studio.'; progress.className = 'error'; return; }
      busy = true; importButton.disabled = true; detect.disabled = true; input.disabled = true; collectionSelect.disabled = true; categorySelect.disabled = true;
      let imported = 0, skipped = 0, failed = 0, firstError = '';
      for (let i = 0; i < chosen.length; i++) {
        const item = chosen[i], sheet = sheets[item.sheetIndex];
        progress.textContent = 'Preparando e importando ' + (i + 1) + ' de ' + chosen.length + ' · ' + item.name;
        try {
          const pad = Number(padding.value);
          const x = Math.max(0, Math.floor(item.box.left * sheet.scaleX - pad));
          const y = Math.max(0, Math.floor(item.box.top * sheet.scaleY - pad));
          const right = Math.min(sheet.width, Math.ceil((item.box.right + 1) * sheet.scaleX + pad));
          const bottom = Math.min(sheet.height, Math.ceil((item.box.bottom + 1) * sheet.scaleY + pad));
          const w = right - x, h = bottom - y;
          if (w < 1 || h < 1) throw new Error('El recorte no tiene dimensiones válidas.');
          const outW = Math.max(1024, w), outH = Math.max(1024, h);
          const canvas = document.createElement('canvas'); canvas.width = outW; canvas.height = outH;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(sheet.image, x, y, w, h, Math.floor((outW-w)/2), Math.floor((outH-h)/2), w, h);
          const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
          if (!blob || blob.size < 33) throw new Error('No se pudo generar el PNG.');
          const baseName = slugify(item.name);
          if (!baseName) throw new Error('Añade un nombre válido al sticker.');
          const form = new FormData();
          const filename = baseName + '.png';
          form.append('file', new File([blob], filename, { type: 'image/png' }), filename);
          form.append('title', String(item.name).trim().slice(0,180));
          form.append('slug', baseName);
          form.append('category', categorySelect.value);
          form.append('collection_id', collectionSelect.value === '__none' ? '' : collectionSelect.value);
          const response = await fetch(apiUrl + '/functions/v1/pop-peel-sticker-import', { method:'POST', headers:{ apikey:apiKey, Authorization:'Bearer '+session.access_token }, body:form });
          const result = await response.json().catch(() => ({}));
          if (response.ok && result.ok) imported++;
          else if (response.status === 409 && /already exists/i.test(result.error || '')) skipped++;
          else { failed++; if (!firstError) firstError = result.error || 'Error al importar'; }
        } catch (error) { failed++; if (!firstError) firstError = error.message || 'Error al preparar el recorte'; }
      }
      progress.textContent = 'Proceso terminado: ' + imported + ' guardados · ' + skipped + ' duplicados omitidos · ' + failed + ' errores.' + (firstError ? ' Primer error: ' + firstError : '');
      progress.className = failed ? 'error' : 'ok';
      busy = false; detect.disabled = false; input.disabled = false; collectionSelect.disabled = false; categorySelect.disabled = false; updateSummary();
      if (imported && typeof onImported === 'function') await onImported(imported, skipped, failed);
    });
    return panel;
  }
  window.ppStickerSheetSplitter = { mount, detectComponents };
})();