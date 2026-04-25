import React, { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  horizontalListSortingStrategy,
} from '@dnd-kit/sortable';
import { SortableImageItem } from './SortableImageItem';
import { Button } from '@/components/ui/button';
import { UploadCloud, Loader2, Play, TriangleAlert } from 'lucide-react';

export interface UploadedImage {
  id: string;
  data: string;
  mimeType: string;
  file: File;
}

interface ImageUploaderProps {
  images: UploadedImage[];
  setImages: React.Dispatch<React.SetStateAction<UploadedImage[]>>;
  onGenerate: () => void;
  isGenerating: boolean;
}

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB per file
const MAX_IMAGE_COUNT = 20;

export function ImageUploader({ images, setImages, onGenerate, isGenerating }: ImageUploaderProps) {
  const [validationError, setValidationError] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const onDrop = useCallback((acceptedFiles: File[]) => {
    setValidationError(null);

    // Check total count
    const remainingSlots = MAX_IMAGE_COUNT - images.length;
    if (remainingSlots <= 0) {
      setValidationError(`Maximum ${MAX_IMAGE_COUNT} images allowed. Please remove some before adding more.`);
      return;
    }

    // Filter out oversized files and limit count
    const oversizedFiles: string[] = [];
    const validFiles: File[] = [];
    
    for (const file of acceptedFiles) {
      if (file.size > MAX_FILE_SIZE) {
        oversizedFiles.push(`${file.name} (${(file.size / (1024 * 1024)).toFixed(1)} MB)`);
      } else {
        validFiles.push(file);
      }
    }

    if (oversizedFiles.length > 0) {
      setValidationError(`Files too large (max 10 MB each): ${oversizedFiles.join(', ')}`);
    }

    const filesToProcess = validFiles.slice(0, remainingSlots);
    if (filesToProcess.length < validFiles.length) {
      setValidationError(prev => {
        const msg = `Only ${filesToProcess.length} of ${validFiles.length} files added (max ${MAX_IMAGE_COUNT} total).`;
        return prev ? `${prev} ${msg}` : msg;
      });
    }

    filesToProcess.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const MAX_WIDTH = 1280;
          const MAX_HEIGHT = 1280;
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > MAX_WIDTH) {
              height *= MAX_WIDTH / width;
              width = MAX_WIDTH;
            }
          } else {
            if (height > MAX_HEIGHT) {
              width *= MAX_HEIGHT / height;
              height = MAX_HEIGHT;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, width, height);
          
          // Compress to JPEG to save space
          const dataUrl = canvas.toDataURL('image/jpeg', 0.8);

          setImages((prev) => [
            ...prev,
            {
              id: crypto.randomUUID(),
              data: dataUrl,
              mimeType: 'image/jpeg',
              file,
            },
          ]);
        };
        img.onerror = () => {
          setValidationError(prev => {
            const msg = `Failed to load image: ${file.name}`;
            return prev ? `${prev} ${msg}` : msg;
          });
        };
        img.src = e.target?.result as string;
      };
      reader.onerror = () => {
        setValidationError(prev => {
          const msg = `Failed to read file: ${file.name}`;
          return prev ? `${prev} ${msg}` : msg;
        });
      };
      reader.readAsDataURL(file);
    });
  }, [setImages, images.length]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/*': ['.png', '.jpg', '.jpeg', '.webp']
    }
  } as any);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      setImages((items) => {
        const oldIndex = items.findIndex((item) => item.id === active.id);
        const newIndex = items.findIndex((item) => item.id === over.id);
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  };

  const removeImage = (id: string) => {
    setImages((prev) => prev.filter((img) => img.id !== id));
    setValidationError(null);
  };

  return (
    <div className="space-y-6">
      {/* Validation error */}
      {validationError && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 flex items-start gap-2 text-sm">
          <TriangleAlert className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
          <p className="text-amber-800">{validationError}</p>
          <button 
            onClick={() => setValidationError(null)} 
            className="ml-auto text-amber-400 hover:text-amber-600 text-lg leading-none"
          >
            ×
          </button>
        </div>
      )}

      <div
        {...getRootProps()}
        className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-colors ${
          isDragActive ? 'border-primary bg-primary/5' : 'border-muted-foreground/25 hover:border-primary/50'
        }`}
      >
        <input {...getInputProps()} />
        <UploadCloud className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
        <p className="text-lg font-medium">Drag & drop screenshots here</p>
        <p className="text-sm text-muted-foreground mt-1">or click to select files</p>
        <p className="text-xs text-muted-foreground mt-2">Max 10 MB per file · Up to {MAX_IMAGE_COUNT} images</p>
      </div>

      {images.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
            Uploaded Screenshots ({images.length}/{MAX_IMAGE_COUNT})
          </h3>
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={images.map(img => img.id)}
              strategy={horizontalListSortingStrategy}
            >
              <div className="flex flex-wrap gap-4">
                {images.map((image, index) => (
                  <SortableImageItem
                    key={image.id}
                    id={image.id}
                    url={image.data}
                    index={index}
                    onRemove={() => removeImage(image.id)}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>

          <div className="flex justify-end pt-4 border-t">
            <Button
              onClick={onGenerate}
              disabled={isGenerating || images.length === 0}
              size="lg"
              className="w-full sm:w-auto"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  Analyzing Screenshots...
                </>
              ) : (
                <>
                  <Play className="mr-2 h-5 w-5" />
                  Generate Job Aid
                </>
              )}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
