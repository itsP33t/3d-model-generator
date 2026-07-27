'use client'

import React, { useEffect, useState } from 'react'

interface ModelViewerProps {
  src: string
  alt?: string
  className?: string
}

export function ModelViewer({ src, alt = '3D model', className }: ModelViewerProps) {
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    import('@google/model-viewer').then(() => setMounted(true))
  }, [])

  // Cast to avoid JSX type conflict with React's intrinsic element checks
  const MV = 'model-viewer' as unknown as React.ElementType

  if (!mounted) {
    return (
      <div className={`flex items-center justify-center bg-ink-4 rounded-md ${className ?? ''}`}>
        <span className="font-mono text-label text-paper-2 uppercase">Loading viewer</span>
      </div>
    )
  }

  return (
    <MV
      src={src}
      alt={alt}
      camera-controls=""
      auto-rotate=""
      shadow-intensity="1"
      style={{ width: '100%', height: '100%' }}
      className={className}
    />
  )
}
