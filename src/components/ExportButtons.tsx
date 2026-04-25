import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { File as FileIcon } from 'lucide-react';
import { JobAidData } from '../services/geminiService';

interface ExportButtonsProps {
  data: JobAidData;
  contentRef: React.RefObject<HTMLDivElement>;
}

function safeFilename(title: string | undefined | null): string {
  return (title ?? '').replace(/[^a-z0-9]/gi, '_').toLowerCase() || 'job_aid';
}

/**
 * Build the static SVG markup for the flowchart.
 * Mirror of StaticFlowchart.tsx but returns raw HTML string.
 */
function buildFlowchartSVG(nodes: any[], edges: any[]): string {
  if (!nodes || nodes.length === 0) return '';

  const NODE_WIDTH = 200;
  const NODE_HEIGHT = 80;
  const NODE_RADIUS = 12;
  const HANDLE_RADIUS = 5;
  const padding = 40;

  const nodeMap = new Map<string, any>();
  nodes.forEach(n => nodeMap.set(n.id, n));

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  nodes.forEach(n => {
    minX = Math.min(minX, n.position.x);
    minY = Math.min(minY, n.position.y);
    maxX = Math.max(maxX, n.position.x + NODE_WIDTH);
    maxY = Math.max(maxY, n.position.y + NODE_HEIGHT);
  });

  const vbX = minX - padding;
  const vbY = minY - padding;
  const vbW = maxX - minX + padding * 2;
  const vbH = maxY - minY + padding * 2;

  let edgeSvg = '';
  edges.forEach((edge: any) => {
    const src = nodeMap.get(edge.source);
    const tgt = nodeMap.get(edge.target);
    if (!src || !tgt) return;

    const x1 = src.position.x + NODE_WIDTH;
    const y1 = src.position.y + NODE_HEIGHT / 2;
    const x2 = tgt.position.x;
    const y2 = tgt.position.y + NODE_HEIGHT / 2;
    const midX = (x1 + x2) / 2;

    edgeSvg += `<path d="M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}" fill="none" stroke="#94a3b8" stroke-width="2" stroke-linecap="round" marker-end="url(#arrowhead)"/>`;
    edgeSvg += `<circle cx="${x1}" cy="${y1}" r="${HANDLE_RADIUS}" fill="#94a3b8"/>`;
  });

  let nodeSvg = '';
  nodes.forEach((node: any) => {
    const x = node.position.x;
    const y = node.position.y;

    const maxCharsPerLine = 25;
    const words = (node.data?.label || '').split(' ');
    const lines: string[] = [];
    let currentLine = '';
    words.forEach((word: string) => {
      if ((currentLine + ' ' + word).trim().length > maxCharsPerLine && currentLine) {
        lines.push(currentLine.trim());
        currentLine = word;
      } else {
        currentLine = currentLine ? currentLine + ' ' + word : word;
      }
    });
    if (currentLine) lines.push(currentLine.trim());

    const roleHeight = node.data?.role ? 16 : 0;
    const textStartY = y + (NODE_HEIGHT - (lines.length * 16 + roleHeight)) / 2 + roleHeight;

    nodeSvg += `<rect x="${x}" y="${y}" width="${NODE_WIDTH}" height="${NODE_HEIGHT}" rx="${NODE_RADIUS}" ry="${NODE_RADIUS}" fill="#ffffff" stroke="#e2e8f0" stroke-width="2"/>`;

    if (node.data?.role) {
      nodeSvg += `<text x="${x + 12}" y="${y + 16}" font-size="9" font-weight="700" fill="#00858E" font-family="'Geist Variable', sans-serif" text-anchor="start">${escapeHtml(node.data.role.toUpperCase())}</text>`;
    }

    lines.forEach((line: string, i: number) => {
      nodeSvg += `<text x="${x + 12}" y="${textStartY + i * 16 + 12}" font-size="12" font-weight="600" fill="#002855" font-family="'Geist Variable', sans-serif" text-anchor="start">${escapeHtml(line)}</text>`;
    });
  });

  const arrowDefs = `<defs><marker id="arrowhead" markerWidth="10" markerHeight="8" refX="9" refY="4" orient="auto" markerUnits="userSpaceOnUse"><polygon points="0 0, 10 4, 0 8" fill="#94a3b8"/></marker></defs>`;

  return `<svg viewBox="${vbX} ${vbY} ${vbW} ${vbH}" width="100%" style="width:100%" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet">${arrowDefs}${edgeSvg}${nodeSvg}</svg>`;
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * Build full standalone HTML document for print-to-PDF.
 * This produces a completely self-contained HTML page with embedded styles
 * that renders identically to the preview, with proper page breaks.
 */
function buildPrintableHTML(data: JobAidData): string {
  const mandatoryFields = data.mandatoryFields ?? [];
  const proTips = data.proTips ?? [];
  const flowchartSVG = buildFlowchartSVG(
    data.reactFlow?.nodes || [],
    data.reactFlow?.edges || []
  );

  // Build steps HTML
  const stepsHTML = data.steps.map((step, index) => {
    const fieldsHTML = (step.fields && step.fields.length > 0)
      ? `<div class="fields-container">${step.fields.map(f => `
          <div class="field-card">
            <h4 class="field-name">${escapeHtml(f.name || '')}</h4>
            <p class="field-explanation">${escapeHtml(f.explanation || '')}</p>
          </div>
        `).join('')}</div>`
      : '';

    const imagesHTML = (!step.hideImage && step.images && step.images.length > 0)
      ? `<div class="step-images">${step.images.map((img, i) =>
          `<img src="${img}" alt="Step ${step.stepNumber} Image ${i + 1}" class="step-image"/>`
        ).join('')}</div>`
      : '';

    return `
      <div class="step-card">
        <div class="step-content ${step.hideImage ? 'full-width' : ''}">
          <div class="step-header">
            <span class="step-number">${String(step.stepNumber).padStart(2, '0')}</span>
            <h3 class="step-title">${escapeHtml(step.stepTitle || '')}</h3>
          </div>
          <p class="step-instruction">${escapeHtml(step.instruction || '')}</p>
          ${fieldsHTML}
        </div>
        ${imagesHTML}
      </div>
    `;
  }).join('');

  // Footer sections
  let footerHTML = '';
  if (mandatoryFields.length > 0 || proTips.length > 0) {
    footerHTML = '<div class="footer-grid">';
    if (mandatoryFields.length > 0) {
      footerHTML += `
        <div class="mandatory-card">
          <div class="mandatory-header">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
            <h3 class="mandatory-title">MANDATORY FIELDS</h3>
          </div>
          <p class="mandatory-desc">All fields marked with a red asterisk (*) are required to proceed. For this process, this strictly includes:</p>
          <ul class="mandatory-list">
            ${mandatoryFields.map(f => `<li>${escapeHtml(f)}</li>`).join('')}
          </ul>
        </div>
      `;
    }
    if (proTips.length > 0) {
      footerHTML += `
        <div class="protips-card">
          <div class="protips-header">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#00858E" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
            <h3 class="protips-title">PRO-TIPS</h3>
          </div>
          <ul class="protips-list">
            ${proTips.map((tip, idx) => `
              <li>
                <span class="protip-number">${idx + 1}</span>
                <p>${escapeHtml(tip)}</p>
              </li>
            `).join('')}
          </ul>
        </div>
      `;
    }
    footerHTML += '</div>';
  }

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>${escapeHtml(data.title || 'Job Aid')}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap');

    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      color: #1e293b;
      background: #fcfcfc;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
      color-adjust: exact !important;
    }

    .container {
      max-width: 760px;
      margin: 0 auto;
      padding: 56px 40px 64px;
    }

    /* ----- Header ----- */
    .header-section {
      margin-bottom: 48px;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .logo-image {
      display: block;
      max-height: 56px;
      width: auto;
      height: auto;
      object-fit: contain;
      margin-bottom: 20px;
    }
    .category-badge {
      display: inline-block;
      border: 1.5px solid #00858E;
      border-radius: 9999px;
      padding: 4px 14px;
      margin-bottom: 20px;
    }
    .category-badge span {
      color: #00858E;
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.12em;
    }
    h1.main-title {
      font-size: 40px;
      font-weight: 900;
      color: #002855;
      line-height: 1.1;
      margin-bottom: 18px;
      letter-spacing: -0.03em;
    }
    .purpose-text {
      color: #475569;
      font-size: 16px;
      line-height: 1.75;
      max-width: 600px;
    }

    /* ----- Section Headers ----- */
    .section-header {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 20px;
      page-break-after: avoid;
      break-after: avoid;
    }
    .section-bar {
      width: 4px;
      height: 22px;
      background: #00858E;
      border-radius: 2px;
    }
    .section-title {
      font-size: 14px;
      font-weight: 700;
      color: #002855;
      letter-spacing: 0.12em;
      text-transform: uppercase;
    }

    /* ----- Flowchart ----- */
    .flowchart-section {
      margin-bottom: 40px;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .flowchart-container {
      background: #ffffff;
      border-radius: 14px;
      padding: 16px;
      border: 1px solid #f1f5f9;
    }

    /* ----- Steps ----- */
    .steps-section {
      margin-bottom: 20px;
    }
    .step-card {
      background: #ffffff;
      border-radius: 14px;
      padding: 20px 20px;
      border: 1px solid #f1f5f9;
      box-shadow: 0 1px 6px rgba(0,0,0,0.03);
      margin-bottom: 16px;
      display: flex;
      gap: 16px;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .step-content {
      width: 30%;
      flex-shrink: 0;
    }
    .step-content.full-width {
      width: 100%;
    }
    .step-header {
      display: flex;
      align-items: flex-start;
      gap: 12px;
      margin-bottom: 10px;
    }
    .step-number {
      font-size: 36px;
      font-weight: 900;
      font-style: italic;
      color: #00858E;
      line-height: 1;
    }
    .step-title {
      font-size: 18px;
      font-weight: 700;
      color: #002855;
      line-height: 1.3;
      margin-top: 4px;
    }
    .step-instruction {
      color: #475569;
      font-size: 14px;
      line-height: 1.65;
    }

    /* Fields */
    .fields-container {
      margin-top: 14px;
    }
    .field-card {
      background: #f0f7f8;
      border-radius: 10px;
      padding: 12px 14px;
      border: 1px solid #e0f0f1;
      margin-bottom: 8px;
    }
    .field-name {
      font-size: 10px;
      font-weight: 700;
      color: #00858E;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      margin-bottom: 4px;
    }
    .field-explanation {
      font-size: 13px;
      color: #002855;
      font-weight: 500;
      line-height: 1.5;
    }

    /* Step images */
    .step-images {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      background: #f8fafc;
      border-radius: 8px;
      border: 1px solid #f1f5f9;
      padding: 4px;
      gap: 4px;
    }
    .step-image {
      width: 100%;
      height: auto;
      object-fit: contain;
      border-radius: 4px;
      border: 1px solid #e2e8f0;
    }

    /* ----- Footer ----- */
    .footer-grid {
      margin-top: 40px;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 20px;
      page-break-inside: avoid;
      break-inside: avoid;
    }

    .mandatory-card {
      background: #002855;
      color: #ffffff;
      border-radius: 14px;
      padding: 28px;
    }
    .mandatory-header {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 14px;
    }
    .mandatory-title {
      font-weight: 700;
      font-size: 12px;
      letter-spacing: 0.12em;
      text-transform: uppercase;
    }
    .mandatory-desc {
      color: #dbeafe;
      font-size: 13px;
      line-height: 1.6;
      margin-bottom: 18px;
    }
    .mandatory-list {
      list-style: none;
    }
    .mandatory-list li {
      font-weight: 700;
      font-size: 13px;
      margin-bottom: 10px;
    }

    .protips-card {
      background: #ffffff;
      border-radius: 14px;
      padding: 28px;
      border: 1px solid #f1f5f9;
      box-shadow: 0 1px 6px rgba(0,0,0,0.03);
    }
    .protips-header {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 18px;
    }
    .protips-title {
      font-weight: 700;
      font-size: 12px;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: #002855;
    }
    .protips-list {
      list-style: none;
    }
    .protips-list li {
      display: flex;
      gap: 12px;
      margin-bottom: 14px;
    }
    .protip-number {
      font-weight: 700;
      color: #00858E;
      font-size: 13px;
      flex-shrink: 0;
    }
    .protips-list li p {
      font-size: 13px;
      color: #475569;
      line-height: 1.6;
    }

    /* ----- Print ----- */
    @media print {
      body {
        background: white;
        margin: 0;
        padding: 0;
      }
      .container {
        max-width: none;
        padding: 0;
      }
      .step-card { box-shadow: none; }
      .protips-card { box-shadow: none; }
      .logo-shell { box-shadow: none; }
    }

    @page {
      size: A4;
      margin: 16mm 12mm 18mm;
    }

    @page:first {
      margin-top: 18mm;
    }
  </style>
</head>
<body>
  <div class="container">
    <!-- Header -->
    <div class="header-section">
      ${data.companyLogo ? `<img src="${data.companyLogo}" alt="Company logo" class="logo-image"/>` : ''}
      ${data.category ? `<div class="category-badge"><span>${escapeHtml(data.category)}</span></div>` : ''}
      ${data.workdayRole ? `
      <div style="margin-top: 12px; margin-bottom: 4px; display: inline-flex; align-items: center; gap: 6px; background: #f8fafc; border: 1px solid #e2e8f0; padding: 4px 10px; border-radius: 6px;">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#64748b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
        <span style="font-size: 12px; font-weight: 600; color: #475569;">Workday Role:</span>
        <span style="font-size: 12px; font-weight: 500; color: #0f172a;">${escapeHtml(data.workdayRole)}</span>
      </div>
      ` : ''}
      <h1 class="main-title">${escapeHtml(data.title || 'Job Aid')}</h1>
      <p class="purpose-text">${escapeHtml(data.purpose || '')}</p>
    </div>

    <!-- Flowchart -->
    ${flowchartSVG ? `
    <div class="flowchart-section">
      <div class="section-header">
        <div class="section-bar"></div>
        <h2 class="section-title">Process Overview</h2>
      </div>
      <div class="flowchart-container">
        ${flowchartSVG}
      </div>
    </div>
    ` : ''}

    <!-- Steps -->
    <div class="steps-section">
      <div class="section-header">
        <div class="section-bar"></div>
        <h2 class="section-title">Execution Guide</h2>
      </div>
      ${stepsHTML}
    </div>

    <!-- Footer -->
    ${footerHTML}
  </div>
</body>
</html>`;
}

export function ExportButtons({ data, contentRef }: ExportButtonsProps) {
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const exportToPdf = async () => {
    setIsExportingPdf(true);
    setExportError(null);

    // Create the iframe BEFORE the try block so the finally can always clean it up,
    // even if iframeDoc is null or print() throws.
    const iframe = document.createElement('iframe');
    iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:none;opacity:0;';
    document.body.appendChild(iframe);

    try {
      const htmlContent = buildPrintableHTML(data);
      const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
      if (!iframeDoc) throw new Error('Could not access print frame.');

      iframeDoc.open();
      iframeDoc.write(htmlContent);
      iframeDoc.close();

      // Wait for images + fonts to load before printing
      await new Promise<void>((resolve) => {
        const imgs = iframeDoc.querySelectorAll('img');
        let loaded = 0;
        const total = imgs.length;

        if (total === 0) { setTimeout(resolve, 800); return; }

        const check = () => { loaded++; if (loaded >= total) setTimeout(resolve, 500); };
        imgs.forEach(img => { if (img.complete) { check(); } else { img.onload = check; img.onerror = check; } });

        setTimeout(resolve, 5000); // Hard fallback
      });

      iframe.contentWindow?.print();
    } catch (error: any) {
      console.error('PDF export failed:', error);
      setExportError('PDF export failed. Please try again.');
    } finally {
      // Always remove the iframe from the DOM, whether printing succeeded or failed.
      setTimeout(() => {
        if (document.body.contains(iframe)) document.body.removeChild(iframe);
      }, 1500);
      setIsExportingPdf(false);
    }
  };



  return (
    <div className="flex items-center gap-4">
      {exportError && (
        <span className="text-red-500 text-sm">{exportError}</span>
      )}
      <Button onClick={exportToPdf} disabled={isExportingPdf} variant="outline">
        <FileIcon className="mr-2 h-4 w-4" />
        {isExportingPdf ? 'Exporting...' : 'Export PDF'}
      </Button>
    </div>
  );
}
