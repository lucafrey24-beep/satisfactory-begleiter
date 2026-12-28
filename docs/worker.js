importScripts('parser.js', 'extract.js');
onmessage = e => {
  try {
    let last = 0;
    const save = SFP.Parser.ParseSave(e.data.name, e.data.buf, { onProgressCallback: p => { if (p - last > .02) { last = p; postMessage({ p }); } } });
    postMessage({ p: 1 });
    postMessage({ sum: Extract.run(save, e.data.GD) });
  } catch (err) { postMessage({ err: String(err?.message || err) }); }
};
