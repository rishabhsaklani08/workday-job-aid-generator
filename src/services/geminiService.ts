/**
 * Gemini Service — Client-side module.
 * All AI calls go through the Express API proxy at /api/*.
 * The API key is NEVER exposed to the browser.
 */
import type { Node, Edge } from '@xyflow/react';

export interface JobAidStep {
  stepNumber: number;
  stepTitle: string;
  instruction: string;
  fields: { name: string; explanation: string }[];
  hideImage?: boolean;
  images?: string[];
}

// Re-export XyFlow's own Node/Edge types so the rest of the app
// doesn't need to import from two places.
export type { Node as ReactFlowNode, Edge as ReactFlowEdge };

export interface JobAidData {
  category: string;
  workdayRole?: string;
  title: string;
  purpose: string;
  companyLogo?: string | null;
  steps: JobAidStep[];
  mandatoryFields: string[];
  proTips: string[];
  reactFlow: {
    nodes: Node[];
    edges: Edge[];
  };
}

export async function rewriteText(text: string, context: string): Promise<string> {
  const response = await fetch('/api/rewrite', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, context }),
  });

  const responseText = await response.text();
  
  if (responseText.trim().startsWith('<')) {
    console.error('Received HTML instead of JSON. Status:', response.status, 'Body:', responseText.substring(0, 200));
    throw new Error('The server encountered an error during rewriting. Please try again.');
  }

  let data;
  try {
    data = JSON.parse(responseText);
  } catch (e) {
    console.error('Failed to parse rewrite response as JSON. Status:', response.status, 'Body:', responseText.substring(0, 200));
    throw new Error(`Server returned an invalid response (Status ${response.status}). Please try again.`);
  }

  if (!response.ok) {
    throw new Error(data.error || `Rewrite failed (${response.status})`);
  }

  return data.text || text;
}

export async function generateJobAid(images: { data: string; mimeType: string }[]): Promise<JobAidData> {
  const response = await fetch('/api/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ images }),
  });

  const responseText = await response.text();
  
  if (responseText.trim().startsWith('<')) {
    console.error('Received HTML instead of JSON. Status:', response.status, 'Body:', responseText.substring(0, 200));
    throw new Error('The server encountered an error and could not process the AI response. Please try again with fewer images.');
  }

  let data;
  try {
    data = JSON.parse(responseText);
  } catch (e) {
    console.error('Failed to parse response as JSON. Status:', response.status, 'Body:', responseText.substring(0, 200));
    throw new Error(`Server returned an invalid response (Status ${response.status}). Please try again.`);
  }

  if (!response.ok) {
    throw new Error(data.error || `Generation failed (${response.status})`);
  }

  // Client-side defensive defaults (belt-and-suspenders with server)
  data.category = data.category || 'GENERAL';
  data.title = data.title || 'Untitled Job Aid';
  data.purpose = data.purpose || '';
  data.companyLogo = data.companyLogo || null;
  data.steps = Array.isArray(data.steps) ? data.steps : [];
  data.mandatoryFields = Array.isArray(data.mandatoryFields) ? data.mandatoryFields : [];
  data.proTips = Array.isArray(data.proTips) ? data.proTips : [];
  data.reactFlow = data.reactFlow || { nodes: [], edges: [] };
  data.reactFlow.nodes = Array.isArray(data.reactFlow.nodes) ? data.reactFlow.nodes : [];
  data.reactFlow.edges = Array.isArray(data.reactFlow.edges) ? data.reactFlow.edges : [];

  // Ensure each step has a fields array
  data.steps = data.steps.map(step => ({
    ...step,
    fields: Array.isArray(step.fields) ? step.fields : [],
  }));

  return data;
}
