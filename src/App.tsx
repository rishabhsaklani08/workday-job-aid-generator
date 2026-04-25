/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import { UploadedImage, ImageUploader } from './components/ImageUploader';
import { JobAidData, generateJobAid } from './services/geminiService';
import { JobAidEditor } from './components/JobAidEditor';
import { FlowchartEditor } from './components/FlowchartEditor';
import { StaticFlowchart } from './components/StaticFlowchart';
import { ExportButtons } from './components/ExportButtons';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { TriangleAlert, Info } from 'lucide-react';

function AppContent() {
  const [images, setImages] = useState<UploadedImage[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [jobAidData, setJobAidData] = useState<JobAidData | null>(null);
  const [activeTab, setActiveTab] = useState('upload');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showRegenerateConfirm, setShowRegenerateConfirm] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);

  /**
   * Core generation logic — separated so it can be called directly
   * (first time) or after the user confirms they want to overwrite existing work.
   */
  const runGeneration = async () => {
    setIsGenerating(true);
    setErrorMessage(null);
    try {
      const data = await generateJobAid(images.map(img => ({ data: img.data, mimeType: img.mimeType })));

      // Map images to steps — overflow images go to the last step
      const stepsWithImages = data.steps.map((step, index) => ({
        ...step,
        images: images[index] ? [images[index].data] : []
      }));

      // If there are more images than steps, attach extras to the last step
      if (images.length > data.steps.length && stepsWithImages.length > 0) {
        const lastStep = stepsWithImages[stepsWithImages.length - 1];
        for (let i = data.steps.length; i < images.length; i++) {
          lastStep.images.push(images[i].data);
        }
      }

      setJobAidData({ ...data, steps: stepsWithImages });
      setActiveTab('preview');
    } catch (error: any) {
      console.error('Failed to generate job aid:', error);
      setErrorMessage(error.message || 'Failed to generate job aid. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  /**
   * Entry point for the Generate button.
   * Guards against silently overwriting an existing job aid the user may have edited.
   */
  const handleGenerate = () => {
    if (images.length === 0) return;
    if (jobAidData) {
      // A job aid already exists — ask before overwriting
      setShowRegenerateConfirm(true);
      return;
    }
    runGeneration();
  };

  // Safe accessors for optional arrays
  const mandatoryFields = jobAidData?.mandatoryFields ?? [];
  const proTips = jobAidData?.proTips ?? [];

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
        <div className="w-full px-4 md:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-[#002855] rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <h1 className="text-xl font-bold tracking-tight text-[#002855]">Workday Job Aid Generator</h1>
          </div>
        </div>
      </header>

      <main className="w-full px-4 md:px-8 py-8">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-8">
          <div className="sticky top-16 z-40 bg-slate-50/95 backdrop-blur py-4 -mx-4 px-4 md:-mx-8 md:px-8 border-b border-slate-200/50 shadow-[0_4px_20px_-10px_rgba(0,0,0,0.05)]">
            <TabsList className="grid w-full grid-cols-3 max-w-md mx-auto bg-white shadow-sm border border-slate-200">
              <TabsTrigger value="upload">1. Upload</TabsTrigger>
              <TabsTrigger value="edit" disabled={!jobAidData}>2. Edit</TabsTrigger>
              <TabsTrigger value="preview" disabled={!jobAidData}>3. Preview & Export</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="upload" className="space-y-6 max-w-5xl mx-auto">
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <h2 className="text-3xl font-bold tracking-tight text-[#002855]">Generate Job Aids in Seconds</h2>
              <p className="text-slate-500 text-lg">
                Upload your Workday screenshots in order, and our AI will automatically extract the steps, fields, and generate a professional document and flowchart.
              </p>
            </div>

            {/* Error banner */}
            {errorMessage && (
              <div className="max-w-2xl mx-auto bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-3">
                <TriangleAlert className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                <div>
                  <p className="text-red-800 text-sm font-medium">Generation Failed</p>
                  <p className="text-red-600 text-sm mt-1">{errorMessage}</p>
                  {errorMessage.includes('GEMINI_API_KEY_INVALID') && (
                    <div className="mt-3 pt-3 border-t border-red-100">
                      <p className="text-red-700 text-xs font-semibold uppercase tracking-wider">How to fix:</p>
                      <ol className="mt-1 text-xs text-red-600 list-decimal list-inside space-y-1">
                        <li>Click the <strong>Settings</strong> (gear icon) in the top right.</li>
                        <li>Select <strong>Secrets</strong>.</li>
                        <li>Ensure the <code>GEMINI_API_KEY</code> secret is set to <strong>AI Studio Free Tier</strong> or your own valid key.</li>
                        <li>Try generating again.</li>
                      </ol>
                    </div>
                  )}
                </div>
                <button 
                  onClick={() => setErrorMessage(null)} 
                  className="ml-auto text-red-400 hover:text-red-600 text-lg leading-none"
                >
                  ×
                </button>
              </div>
            )}

            <Card className="border-slate-200 shadow-sm">
              <CardContent className="p-6">
                <ImageUploader
                  images={images}
                  setImages={setImages}
                  onGenerate={handleGenerate}
                  isGenerating={isGenerating}
                />
              </CardContent>
            </Card>
          </TabsContent>

          {jobAidData && (
            <>
              <TabsContent value="edit" className="space-y-8">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  <div className="space-y-6">
                    <h2 className="text-2xl font-semibold tracking-tight text-[#002855]">Edit Content</h2>
                    <JobAidEditor data={jobAidData} onChange={setJobAidData} />
                  </div>
                  <div className="space-y-6">
                    <h2 className="text-2xl font-semibold tracking-tight text-[#002855]">Flowchart</h2>
                    <div className="sticky top-40 bg-white p-2 rounded-xl shadow-sm border border-slate-200">
                      <FlowchartEditor 
                        nodes={jobAidData.reactFlow?.nodes || []} 
                        edges={jobAidData.reactFlow?.edges || []} 
                        onChange={(nodes, edges) => setJobAidData({ ...jobAidData, reactFlow: { nodes, edges } })} 
                      />
                    </div>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="preview" className="space-y-6">
                <div className="flex justify-between items-center">
                  <h2 className="text-2xl font-semibold tracking-tight text-[#002855]">Preview</h2>
                  <ExportButtons data={jobAidData} contentRef={previewRef} />
                </div>
                
                <div className="bg-[#e2e8f0] p-4 sm:p-8 rounded-xl overflow-hidden shadow-inner">
                  {/* PDF Container */}
                  <div ref={previewRef} className="bg-[#fcfcfc] w-full">
                    <div className="p-10 sm:p-16 font-sans text-[#1e293b] max-w-7xl mx-auto">
                      
                      {/* Header Section */}
                      <div className="mb-12 avoid-break">
                        {jobAidData.companyLogo && (
                          <div className="mb-6">
                            <img
                              src={jobAidData.companyLogo}
                              alt="Company logo"
                              className="max-h-14 w-auto object-contain"
                            />
                          </div>
                        )}
                        {jobAidData.category && (
                          <div className="inline-block border border-[#00858E] rounded-full px-3 py-1 mb-4">
                            <span className="text-[#00858E] text-[10px] font-bold uppercase tracking-widest">
                              {jobAidData.category}
                            </span>
                          </div>
                        )}
                        {jobAidData.workdayRole && (
                          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-md mb-6 w-fit">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-500"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                            <span className="text-xs font-semibold text-slate-600">Workday Role:</span>
                            <span className="text-xs font-medium text-slate-900">{jobAidData.workdayRole}</span>
                          </div>
                        )}
                        <h1 className="text-5xl font-extrabold text-[#002855] leading-[1.1] mb-6 tracking-tight">
                          {jobAidData.title}
                        </h1>
                        <p className="text-[#475569] text-lg leading-relaxed max-w-3xl">
                          {jobAidData.purpose}
                        </p>
                      </div>

                      {/* Process Overview */}
                      <div className="mb-12 avoid-break">
                        <div className="flex items-center gap-3 mb-6">
                          <div className="w-1 h-6 bg-[#00858E]"></div>
                          <h2 className="text-lg font-bold text-[#002855] tracking-widest uppercase">
                            Process Overview
                          </h2>
                        </div>
                        <div className="bg-[#ffffff] rounded-2xl p-4 border border-[#f1f5f9]">
                          <StaticFlowchart 
                            nodes={jobAidData.reactFlow?.nodes || []} 
                            edges={jobAidData.reactFlow?.edges || []} 
                          />
                        </div>
                      </div>

                      {/* Execution Guide */}
                      <div>
                        <div className="flex items-center gap-3 mb-8 avoid-break">
                          <div className="w-1 h-6 bg-[#00858E]"></div>
                          <h2 className="text-lg font-bold text-[#002855] tracking-widest uppercase">
                            Execution Guide
                          </h2>
                        </div>

                        <div className="space-y-8">
                          {jobAidData.steps.map((step, index) => (
                            <div key={index} className="avoid-break bg-[#ffffff] rounded-2xl p-5 shadow-[0_2px_10px_rgba(0,0,0,0.04)] border border-[#f1f5f9] flex flex-col md:flex-row gap-4">
                              
                              {/* Left: Text Content */}
                              <div className={`w-full ${step.hideImage ? '' : 'md:w-[30%]'} space-y-4`}>
                                <div className="flex items-start gap-4">
                                  <span className="text-5xl font-black italic text-[#00858E] leading-none">
                                    {String(step.stepNumber).padStart(2, '0')}
                                  </span>
                                  <h3 className="text-2xl font-bold text-[#002855] leading-tight mt-1">
                                    {step.stepTitle}
                                  </h3>
                                </div>
                                <p className="text-[#475569] leading-relaxed">
                                  {step.instruction}
                                </p>
                                
                                {step.fields && step.fields.length > 0 && (
                                  <div className="space-y-3 pt-2">
                                    {step.fields.map((field, fIndex) => (
                                      <div key={fIndex} className="bg-[#f0f7f8] rounded-xl p-4 border border-[#e0f0f1]">
                                        <h4 className="text-[11px] font-bold text-[#00858E] uppercase tracking-widest mb-1.5">
                                          {field.name}
                                        </h4>
                                        <p className="text-sm text-[#002855] font-medium leading-relaxed">
                                          {field.explanation}
                                        </p>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>

                              {/* Right: Screenshot(s) */}
                              {!step.hideImage && (
                                <div className="w-full md:w-[70%] flex flex-col items-center justify-center bg-[#f8fafc] rounded-lg overflow-hidden border border-[#f1f5f9] p-1 gap-1">
                                  {step.images && step.images.length > 0 ? (
                                    step.images.map((imgData, imgIndex) => (
                                      <img 
                                        key={imgIndex}
                                        src={imgData} 
                                        alt={`Step ${step.stepNumber} - Image ${imgIndex + 1}`} 
                                        className="w-full h-auto object-contain rounded-lg border border-[#e2e8f0]"
                                      />
                                    ))
                                  ) : (
                                    <div className="text-[#94a3b8] text-sm italic py-10">No image provided</div>
                                  )}
                                </div>
                              )}

                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Footer Notes (Mandatory & Pro-tips) */}
                      {(mandatoryFields.length > 0 || proTips.length > 0) && (
                        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-6 avoid-break">
                          
                          {mandatoryFields.length > 0 && (
                            <div className="bg-[#002855] text-[#ffffff] rounded-2xl p-8">
                              <div className="flex items-center gap-2 mb-4">
                                <TriangleAlert className="w-5 h-5 text-[#ffffff]" />
                                <h3 className="font-bold tracking-widest uppercase text-sm">Mandatory Fields</h3>
                              </div>
                              <p className="text-[#dbeafe] text-sm mb-6 leading-relaxed">
                                All fields marked with a red asterisk (*) are required to proceed. For this process, this strictly includes:
                              </p>
                              <ul className="space-y-3">
                                {mandatoryFields.map((field, idx) => (
                                  <li key={idx} className="font-bold text-sm">{field}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {proTips.length > 0 && (
                            <div className="bg-[#ffffff] rounded-2xl p-8 shadow-[0_2px_10px_rgba(0,0,0,0.04)] border border-[#f1f5f9]">
                              <div className="flex items-center gap-2 mb-6">
                                <Info className="w-5 h-5 text-[#00858E]" />
                                <h3 className="font-bold tracking-widest uppercase text-sm text-[#002855]">Pro-Tips</h3>
                              </div>
                              <ul className="space-y-5">
                                {proTips.map((tip, idx) => (
                                  <li key={idx} className="flex gap-4">
                                    <span className="font-bold text-[#00858E] text-sm">{idx + 1}</span>
                                    <p className="text-sm text-[#475569] leading-relaxed">{tip}</p>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                        </div>
                      )}

                    </div>
                  </div>
                </div>
              </TabsContent>
            </>
          )}
        </Tabs>
      </main>

      {/* Confirm-before-overwrite dialog — prevents accidental loss of edited content */}
      <Dialog open={showRegenerateConfirm} onOpenChange={setShowRegenerateConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Regenerate Job Aid?</DialogTitle>
            <DialogDescription>
              You have already generated a job aid and may have made edits. Regenerating will
              overwrite all current content with a fresh AI analysis.{' '}
              <strong>This cannot be undone.</strong>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setShowRegenerateConfirm(false)}
            >
              Keep Current
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setShowRegenerateConfirm(false);
                runGeneration();
              }}
            >
              Yes, Regenerate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
