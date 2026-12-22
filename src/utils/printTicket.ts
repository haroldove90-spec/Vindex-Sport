/**
 * Utilidad robusta para imprimir tickets y comprobantes en navegadores web.
 * Soporta ejecución dentro de iframes (como AI Studio), impresión aislada sin overlays
 * y fallback automático con notificación si el navegador bloquea window.print().
 */
export function printTicketElement(elementId: string, onFallbackPdf?: () => void): boolean {
  try {
    const sourceEl = document.getElementById(elementId);
    if (!sourceEl) {
      window.print();
      return true;
    }

    // Crear un iframe temporal invisible para imprimir exclusivamente el ticket
    const iframe = document.createElement('iframe');
    iframe.setAttribute(
      'style',
      'position: fixed; right: 0; bottom: 0; width: 0; height: 0; border: 0; visibility: hidden;'
    );
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) {
      window.print();
      return true;
    }

    // Inyectar HTML limpio con estilos universales y dimensiones de ticket (80mm)
    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html lang="es">
        <head>
          <meta charset="utf-8">
          <title>Comprobante de Remisión</title>
          <style>
            @page {
              size: auto;
              margin: 6mm;
            }
            body {
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
              color: #282829;
              background: #ffffff;
              margin: 0;
              padding: 8px;
              font-size: 11px;
              line-height: 1.4;
            }
            * {
              box-sizing: border-box;
            }
            img {
              max-height: 52px;
              display: block;
              margin: 0 auto;
            }
            .text-center { text-align: center; }
            .text-right { text-align: right; }
            .font-bold { font-weight: 700; }
            .font-mono-num { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, monospace; }
            .border-dashed { border-style: dashed; }
            .border-t { border-top: 1px dashed #d1d5db; padding-top: 8px; margin-top: 8px; }
            .border-b { border-bottom: 1px dashed #d1d5db; padding-bottom: 8px; margin-bottom: 8px; }
            .flex { display: flex; }
            .justify-between { justify-content: space-between; }
            .items-center { align-items: center; }
            .rounded-xl { border-radius: 8px; }
            .bg-dark { background-color: #282829; color: #ffffff; padding: 8px; border-radius: 8px; }
            .bg-light { background-color: #f3f4f6; padding: 8px; border-radius: 8px; }
            .text-muted { color: #6b7280; }
            .text-rose { color: #e11d48; }
            .text-emerald { color: #059669; }
            .w-full { width: 100%; }
          </style>
        </head>
        <body>
          <div style="max-width: 360px; margin: 0 auto;">
            ${sourceEl.innerHTML}
          </div>
        </body>
      </html>
    `);
    doc.close();

    // Esperar renderizado y llamar a print
    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch (printErr) {
        console.warn('Iframe print blocked, invoking standard print / fallback', printErr);
        try {
          window.print();
        } catch {
          onFallbackPdf?.();
        }
      } finally {
        setTimeout(() => {
          try {
            if (document.body.contains(iframe)) {
              document.body.removeChild(iframe);
            }
          } catch {}
        }, 3000);
      }
    }, 250);

    return true;
  } catch (err) {
    console.warn('Print ticket error', err);
    try {
      window.print();
      return true;
    } catch {
      onFallbackPdf?.();
      return false;
    }
  }
}
