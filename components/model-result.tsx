import { Download, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { ModelViewer } from '@/components/model-viewer/model-viewer'

interface ModelResultProps {
  modelUrl: string
  renderDataUri: string
  onReset: () => void
}

export function ModelResult({ modelUrl, renderDataUri, onReset }: ModelResultProps) {
  function downloadRender() {
    const ext = renderDataUri.split(';')[0].split('/')[1] ?? 'png'
    const a = document.createElement('a')
    a.href = renderDataUri
    a.download = `render.${ext}`
    a.click()
  }

  function downloadModel() {
    const a = document.createElement('a')
    a.href = modelUrl
    a.download = 'model.glb'
    a.click()
  }

  return (
    <Card className="w-full max-w-lg mx-auto">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>3D Model</CardTitle>
          <Button variant="ghost" size="icon" onClick={onReset} title="Start over">
            <RotateCcw className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="w-full aspect-square rounded-md overflow-hidden bg-muted">
          <ModelViewer src={modelUrl} alt="Generated 3D model" className="w-full h-full" />
        </div>
      </CardContent>
      <CardFooter className="flex gap-2">
        <Button variant="outline" onClick={downloadRender}>
          <Download className="mr-2 h-4 w-4" />
          Download render
        </Button>
        <Button onClick={downloadModel}>
          <Download className="mr-2 h-4 w-4" />
          Download model (.glb)
        </Button>
      </CardFooter>
    </Card>
  )
}
