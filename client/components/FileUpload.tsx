import { useState, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface FileUploadProps {
  onFilesSelected: (files: File[]) => void;
  accept?: string;
  multiple?: boolean;
  maxFiles?: number;
  maxSize?: number; // in bytes
}

export function FileUpload({ 
  onFilesSelected, 
  accept = "*/*", 
  multiple = true, 
  maxFiles = 10,
  maxSize = 100 * 1024 * 1024 // 100MB default
}: FileUploadProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    // Only set drag over to false if we're leaving the drop zone entirely
    if (e.currentTarget.contains(e.relatedTarget as Node)) {
      return;
    }
    setIsDragOver(false);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const validateFiles = (files: File[]): File[] => {
    const validFiles: File[] = [];
    
    for (const file of files) {
      if (file.size > maxSize) {
        console.warn(`File ${file.name} is too large (${(file.size / 1024 / 1024).toFixed(1)}MB). Maximum size is ${(maxSize / 1024 / 1024).toFixed(1)}MB.`);
        continue;
      }
      
      if (validFiles.length >= maxFiles) {
        console.warn(`Maximum ${maxFiles} files allowed.`);
        break;
      }
      
      validFiles.push(file);
    }
    
    return validFiles;
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    const droppedFiles = Array.from(e.dataTransfer.files);
    const validFiles = validateFiles(droppedFiles);
    
    if (validFiles.length > 0) {
      setIsUploading(true);
      // Simulate upload delay
      setTimeout(() => {
        onFilesSelected(validFiles);
        setIsUploading(false);
      }, 500);
    }
  }, [onFilesSelected, maxFiles, maxSize]);

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    const validFiles = validateFiles(selectedFiles);
    
    if (validFiles.length > 0) {
      setIsUploading(true);
      // Simulate upload delay
      setTimeout(() => {
        onFilesSelected(validFiles);
        setIsUploading(false);
      }, 500);
    }
    
    // Reset input value to allow selecting the same file again
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [onFilesSelected, maxFiles, maxSize]);

  const handleBrowseClick = () => {
    fileInputRef.current?.click();
  };

  return (
    <Card 
      className={`
        border-2 border-dashed transition-all duration-300 cursor-pointer
        ${isDragOver 
          ? 'border-blue-400 bg-blue-50 scale-105' 
          : 'border-gray-300 hover:border-gray-400'
        }
        ${isUploading ? 'border-blue-500 bg-blue-50' : ''}
      `}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      onClick={handleBrowseClick}
    >
      <CardContent className="p-12 text-center">
        {isUploading ? (
          <div className="space-y-4">
            <div className="w-16 h-16 mx-auto bg-blue-100 rounded-full flex items-center justify-center">
              <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
            </div>
            <p className="text-lg font-medium text-blue-600">Uploading files...</p>
          </div>
        ) : (
          <div className="space-y-6">
            <div className={`w-20 h-20 mx-auto rounded-full flex items-center justify-center transition-colors ${
              isDragOver ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-400'
            }`}>
              <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path 
                  strokeLinecap="round" 
                  strokeLinejoin="round" 
                  strokeWidth={2} 
                  d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" 
                />
              </svg>
            </div>
            
            <div className="space-y-2">
              <h3 className={`text-xl font-semibold transition-colors ${
                isDragOver ? 'text-blue-600' : 'text-gray-900'
              }`}>
                {isDragOver ? 'Drop your files here' : 'Upload your files'}
              </h3>
              <p className="text-gray-500">
                Drag and drop files here, or click to browse
              </p>
            </div>

            <div className="flex flex-wrap justify-center gap-2 text-sm text-gray-400">
              <span className="px-3 py-1 bg-gray-100 rounded-full">
                Max {maxFiles} files
              </span>
              <span className="px-3 py-1 bg-gray-100 rounded-full">
                Up to {(maxSize / 1024 / 1024).toFixed(0)}MB each
              </span>
              <span className="px-3 py-1 bg-gray-100 rounded-full">
                All formats supported
              </span>
            </div>

            <div className="pt-4">
              <Button 
                variant="outline" 
                className="px-8 text-blue-600 border-blue-600 hover:bg-blue-600 hover:text-white"
                onClick={(e) => {
    e.stopPropagation(); // prevent bubbling to Card
    handleBrowseClick();
  }}
              >
                Choose Files
              </Button>
            </div>
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          multiple={multiple}
          accept={accept}
          className="hidden"
          onChange={handleFileSelect}
        />
      </CardContent>
    </Card>
  );
}
