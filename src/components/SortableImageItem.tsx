import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { X, GripVertical } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface SortableImageItemProps {
  key?: string | number;
  id: string;
  url: string;
  index: number;
  onRemove: () => void;
}

export function SortableImageItem({ id, url, index, onRemove }: SortableImageItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 10 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`relative group rounded-lg border bg-background shadow-sm overflow-hidden ${
        isDragging ? 'opacity-50 ring-2 ring-primary' : ''
      }`}
    >
      <div className="absolute top-2 left-2 bg-black/50 text-white text-xs font-bold px-2 py-1 rounded-md z-10">
        Step {index + 1}
      </div>
      
      <div 
        {...attributes} 
        {...listeners}
        className="absolute top-2 right-10 p-1.5 bg-black/50 text-white rounded-md cursor-grab active:cursor-grabbing opacity-0 group-hover:opacity-100 transition-opacity z-10 hover:bg-black/70"
      >
        <GripVertical className="h-4 w-4" />
      </div>

      <Button
        variant="destructive"
        size="icon"
        className="absolute top-2 right-2 h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity z-10"
        onClick={(e) => {
          e.stopPropagation();
          onRemove();
        }}
      >
        <X className="h-4 w-4" />
      </Button>

      <img
        src={url}
        alt={`Screenshot ${index + 1}`}
        className="h-32 w-48 object-cover"
      />
    </div>
  );
}
