import React, { useRef, useState } from 'react';
import { UploadCloud, FileText, Image as ImageIcon, File as FileIcon, X } from 'lucide-react';

const ACCEPT = '.jpg,.jpeg,.png,.webp,.pdf,.txt';

function fileIcon(file) {
  if (!file) return UploadCloud;
  if (file.type.startsWith('image/')) return ImageIcon;
  if (file.type === 'application/pdf') return FileIcon;
  return FileText;
}

export default function FileDropzone({ file, onChange }) {
  const inputRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);

  const handleFiles = (files) => {
    if (files && files[0]) onChange(files[0]);
  };

  const Icon = fileIcon(file);

  return (
    <div
      className={`dropzone ${dragOver ? 'drag-over' : ''}`}
      onClick={() => inputRef.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        handleFiles(e.dataTransfer.files);
      }}
      role="button"
      tabIndex={0}
    >
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        onChange={(e) => handleFiles(e.target.files)}
      />
      {file ? (
        <div className="dropzone-file">
          <Icon size={20} />
          {file.name}
          <button
            className="icon-btn"
            onClick={(e) => {
              e.stopPropagation();
              onChange(null);
            }}
            aria-label="Remove file"
          >
            <X size={16} />
          </button>
        </div>
      ) : (
        <div>
          <UploadCloud size={26} style={{ color: 'var(--maroon)', marginBottom: 8 }} />
          <p style={{ margin: 0, fontWeight: 600, color: 'var(--ink)' }}>
            Drop a handwritten photo, PDF, or .txt file here
          </p>
          <p style={{ margin: '4px 0 0', fontSize: 12.5 }}>or click to browse — JPG, PNG, PDF, TXT up to 15MB</p>
        </div>
      )}
    </div>
  );
}
