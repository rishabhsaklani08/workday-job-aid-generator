import React, { useState } from 'react';
import { JobAidData, JobAidStep, rewriteText } from '../services/geminiService';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Plus, Trash2, Sparkles, Image as ImageIcon, ImageOff, Loader2 } from 'lucide-react';
import { Switch } from '@/components/ui/switch';


interface JobAidEditorProps {
  data: JobAidData;
  onChange: (data: JobAidData) => void;
}

export function JobAidEditor({ data, onChange }: JobAidEditorProps) {
  const [rewriting, setRewriting] = useState<string | null>(null);
  const [rewriteError, setRewriteError] = useState<string | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);

  const updateField = (field: keyof JobAidData, value: any) => {
    onChange({ ...data, [field]: value });
  };

  const updateStep = (index: number, field: keyof JobAidStep, value: any) => {
    const newSteps = [...data.steps];
    newSteps[index] = { ...newSteps[index], [field]: value };
    onChange({ ...data, steps: newSteps });
  };

  const addStep = () => {
    const newStep: JobAidStep = {
      stepNumber: data.steps.length + 1,
      stepTitle: 'New Step',
      instruction: '',
      fields: [],
      hideImage: false
    };
    onChange({ ...data, steps: [...data.steps, newStep] });
  };

  const handleLogoUpload = (file: File | null) => {
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setLogoError('Please upload an image file for the company logo.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setLogoError('Company logo must be smaller than 5 MB.');
      return;
    }

    setLogoError(null);
    const reader = new FileReader();
    reader.onload = (event) => {
      updateField('companyLogo', (event.target?.result as string) || null);
    };
    reader.onerror = () => {
      setLogoError('Failed to read the logo file. Please try again.');
    };
    reader.readAsDataURL(file);
  };

  const removeStep = (index: number) => {
    const newSteps = data.steps.filter((_, i) => i !== index);
    newSteps.forEach((step, i) => {
      step.stepNumber = i + 1;
    });
    onChange({ ...data, steps: newSteps });
  };

  const handleRewrite = async (text: string, context: string, onComplete: (newText: string) => void, id: string) => {
    if (!text || !text.trim()) return;
    setRewriting(id);
    setRewriteError(null);
    try {
      const newText = await rewriteText(text, context);
      onComplete(newText);
    } catch (error: any) {
      console.error("Rewrite failed:", error);
      setRewriteError(error.message || "AI rewrite failed. Please try again.");
      // Clear error after 5 seconds
      setTimeout(() => setRewriteError(null), 5000);
    } finally {
      setRewriting(null);
    }
  };

  const RewriteButton = ({ text, context, onComplete, id }: { text: string, context: string, onComplete: (t: string) => void, id: string }) => (
    <Button
      variant="ghost"
      size="icon"
      className="h-8 w-8 text-blue-600 hover:text-blue-700 hover:bg-blue-50"
      onClick={() => handleRewrite(text, context, onComplete, id)}
      disabled={rewriting === id || !text || !text.trim()}
      title="Rewrite with AI"
    >
      {rewriting === id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
    </Button>
  );

  return (
    <div className="space-y-8">
      {/* Rewrite error banner */}
      {rewriteError && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-start gap-2 text-sm">
          <Sparkles className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-red-700">{rewriteError}</p>
            {rewriteError.includes('GEMINI_API_KEY_INVALID') && (
              <p className="text-red-600 mt-2 text-xs">
                Please ensure <strong>AI Studio Free Tier</strong> is selected for <code>GEMINI_API_KEY</code> in the Settings (gear icon top-right) &gt; Secrets panel.
              </p>
            )}
          </div>
          <button 
            onClick={() => setRewriteError(null)} 
            className="text-red-400 hover:text-red-600 text-lg leading-none"
          >
            ×
          </button>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Document Overview</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-1">
                <Label htmlFor="company-logo">Company Logo</Label>
                <p className="text-sm text-slate-500">
                  Optional. If added, it appears in the document header and only on the first PDF page.
                </p>
              </div>
              {data.companyLogo && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() => updateField('companyLogo', null)}
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Remove Logo
                </Button>
              )}
            </div>
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-slate-700">
                    {data.companyLogo ? 'Logo ready for header display' : 'No company logo added'}
                  </p>
                  <p className="text-xs text-slate-500">
                    Recommended: transparent PNG or SVG-style artwork on a light background.
                  </p>
                </div>
                <div className="relative">
                  <input
                    id="company-logo"
                    type="file"
                    accept="image/*"
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    onChange={(e) => {
                      handleLogoUpload(e.target.files?.[0] || null);
                      e.currentTarget.value = '';
                    }}
                  />
                  <Button variant="outline" type="button" className="pointer-events-none">
                    <ImageIcon className="mr-2 h-4 w-4" />
                    {data.companyLogo ? 'Replace Logo' : 'Upload Logo'}
                  </Button>
                </div>
              </div>
              {data.companyLogo && (
                <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
                  <img
                    src={data.companyLogo}
                    alt="Company logo preview"
                    className="max-h-16 w-auto object-contain"
                  />
                </div>
              )}
            </div>
            {logoError && (
              <p className="text-sm text-red-600">{logoError}</p>
            )}
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="category">Category</Label>
              <RewriteButton 
                id="category" text={data.category} context="A short category name for a Workday process job aid"
                onComplete={(t) => updateField('category', t)} 
              />
            </div>
            <Input
              id="category"
              value={data.category || ''}
              onChange={(e) => updateField('category', e.target.value)}
              className="font-semibold"
            />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="workdayRole">Workday Role</Label>
              <RewriteButton 
                id="workdayRole" text={data.workdayRole || ''} context="The Workday role that performs this process"
                onComplete={(t) => updateField('workdayRole', t)} 
              />
            </div>
            <Input
              id="workdayRole"
              value={data.workdayRole || ''}
              onChange={(e) => updateField('workdayRole', e.target.value)}
              placeholder="e.g., Accounts Payable Data Entry"
            />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="title">Title</Label>
              <RewriteButton 
                id="title" text={data.title || ''} context={`A title for a Workday process job aid in category: ${data.category}`}
                onComplete={(t) => updateField('title', t)} 
              />
            </div>
            <Input
              id="title"
              value={data.title || ''}
              onChange={(e) => updateField('title', e.target.value)}
              className="font-semibold text-lg"
            />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="purpose">Purpose</Label>
              <RewriteButton 
                id="purpose" text={data.purpose || ''} context={`A 2-3 sentence purpose for a Workday process job aid titled: ${data.title}`}
                onComplete={(t) => updateField('purpose', t)} 
              />
            </div>
            <Textarea
              id="purpose"
              value={data.purpose || ''}
              onChange={(e) => updateField('purpose', e.target.value)}
              rows={3}
            />
          </div>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-semibold">Steps</h3>
          <Button onClick={addStep} variant="outline" size="sm">
            <Plus className="mr-2 h-4 w-4" />
            Add Step
          </Button>
        </div>

        {data.steps.map((step, index) => (
          <Card key={index} className="relative">
            <CardHeader className="pb-3 flex flex-row items-start justify-between space-y-0">
              <CardTitle className="text-base flex items-center gap-2 flex-1 mr-4">
                <span className="whitespace-nowrap">Step {step.stepNumber}:</span>
                <Input 
                  value={step.stepTitle || ''} 
                  onChange={(e) => updateStep(index, 'stepTitle', e.target.value)} 
                  className="w-auto flex-1 font-semibold"
                />
                <RewriteButton 
                  id={`stepTitle-${index}`} text={step.stepTitle || ''} context={`A short, punchy title for step ${step.stepNumber} of a Workday job aid`}
                  onComplete={(t) => updateStep(index, 'stepTitle', t)} 
                />
              </CardTitle>
              <div className="flex items-center gap-2 shrink-0">
                <div className="flex items-center gap-2 mr-2">
                  <Switch 
                    checked={!step.hideImage}
                    onCheckedChange={(checked) => updateStep(index, 'hideImage', !checked)}
                    id={`show-image-${index}`}
                  />
                  <Label htmlFor={`show-image-${index}`} className="text-xs cursor-pointer flex items-center gap-1">
                    {step.hideImage ? <ImageOff className="h-3 w-3" /> : <ImageIcon className="h-3 w-3" />}
                    Show Image
                  </Label>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-muted-foreground hover:text-destructive h-8 w-8"
                  onClick={() => removeStep(index)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Instruction</Label>
                  <RewriteButton 
                    id={`instruction-${index}`} text={step.instruction || ''} context={`A clean, professional instruction for step ${step.stepNumber} (${step.stepTitle}) of a Workday job aid`}
                    onComplete={(t) => updateStep(index, 'instruction', t)} 
                  />
                </div>
                <Textarea
                  value={step.instruction || ''}
                  onChange={(e) => updateStep(index, 'instruction', e.target.value)}
                  rows={2}
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Fields</Label>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="h-6 text-xs"
                    onClick={() => {
                      const newFields = [...(step.fields || []), { name: '', explanation: '' }];
                      updateStep(index, 'fields', newFields);
                    }}
                  >
                    <Plus className="h-3 w-3 mr-1" /> Add Field
                  </Button>
                </div>
                {step.fields && step.fields.length > 0 && (
                  <div className="space-y-2 bg-muted/30 p-3 rounded-md border">
                    {step.fields.map((field, fIndex) => (
                      <div key={fIndex} className="flex gap-2 items-start">
                        <Input
                          className="w-1/3"
                          value={field.name || ''}
                          onChange={(e) => {
                            const newFields = [...step.fields];
                            newFields[fIndex] = { ...newFields[fIndex], name: e.target.value };
                            updateStep(index, 'fields', newFields);
                          }}
                          placeholder="Field Name"
                        />
                        <div className="flex-1 flex gap-1">
                          <Input
                            className="flex-1"
                            value={field.explanation || ''}
                            onChange={(e) => {
                              const newFields = [...step.fields];
                              newFields[fIndex] = { ...newFields[fIndex], explanation: e.target.value };
                              updateStep(index, 'fields', newFields);
                            }}
                            placeholder="Explanation"
                          />
                          <RewriteButton 
                            id={`field-${index}-${fIndex}`} text={field.explanation || ''} context={`An explanation for the field "${field.name}" in step ${step.stepNumber} of a Workday job aid`}
                            onComplete={(t) => {
                              const newFields = [...step.fields];
                              newFields[fIndex] = { ...newFields[fIndex], explanation: t };
                              updateStep(index, 'fields', newFields);
                            }} 
                          />
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-9 w-9 text-muted-foreground hover:text-destructive shrink-0"
                            onClick={() => {
                              const newFields = step.fields.filter((_, i) => i !== fIndex);
                              updateStep(index, 'fields', newFields);
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {!step.hideImage && (
                <div className="space-y-2 pt-2 border-t">
                  <div className="flex items-center justify-between">
                    <Label>Images</Label>
                    <div className="relative">
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        onChange={(e) => {
                          const files = Array.from(e.target.files || []);
                          if (files.length === 0) return;
                          
                          const readers = files.map((file: File) => {
                            return new Promise<string>((resolve, reject) => {
                              if (file.size > 10 * 1024 * 1024) {
                                reject(new Error(`File ${file.name} is too large (max 10 MB)`));
                                return;
                              }
                              const reader = new FileReader();
                              reader.onload = (event) => resolve(event.target?.result as string);
                              reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
                              reader.readAsDataURL(file);
                            });
                          });

                          Promise.allSettled(readers).then(results => {
                            const successfulImages = results
                              .filter((r): r is PromiseFulfilledResult<string> => r.status === 'fulfilled')
                              .map(r => r.value);
                            if (successfulImages.length > 0) {
                              const newImages = [...(step.images || []), ...successfulImages];
                              updateStep(index, 'images', newImages);
                            }
                          });
                        }}
                      />
                      <Button variant="ghost" size="sm" className="h-6 text-xs pointer-events-none">
                        <Plus className="h-3 w-3 mr-1" /> Add Image
                      </Button>
                    </div>
                  </div>
                  {step.images && step.images.length > 0 && (
                    <div className="flex gap-2 overflow-x-auto pb-2">
                      {step.images.map((img, imgIndex) => (
                        <div key={imgIndex} className="relative group shrink-0">
                          <img src={img} alt={`Step ${step.stepNumber} image ${imgIndex + 1}`} className="h-20 w-auto object-cover rounded border" />
                          <Button
                            variant="destructive"
                            size="icon"
                            className="absolute -top-2 -right-2 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                            onClick={() => {
                              const newImages = step.images?.filter((_, i) => i !== imgIndex);
                              updateStep(index, 'images', newImages);
                            }}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Global Notes</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Mandatory Fields</Label>
              <RewriteButton 
                id="mandatory" text={(data.mandatoryFields ?? []).join('\n')} context={`A list of mandatory fields for a Workday process titled: ${data.title}`}
                onComplete={(t) => updateField('mandatoryFields', t.split('\n').filter(n => n.trim() !== ''))} 
              />
            </div>
            <Textarea
              value={(data.mandatoryFields ?? []).join('\n')}
              onChange={(e) => updateField('mandatoryFields', e.target.value.split('\n').filter(n => n.trim() !== ''))}
              placeholder="Enter mandatory fields, one per line"
              rows={3}
            />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Pro-Tips</Label>
              <RewriteButton 
                id="protips" text={(data.proTips ?? []).join('\n')} context={`A list of pro-tips and best practices for a Workday process titled: ${data.title}`}
                onComplete={(t) => updateField('proTips', t.split('\n').filter(n => n.trim() !== ''))} 
              />
            </div>
            <Textarea
              value={(data.proTips ?? []).join('\n')}
              onChange={(e) => updateField('proTips', e.target.value.split('\n').filter(n => n.trim() !== ''))}
              placeholder="Enter pro-tips, one per line"
              rows={3}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
