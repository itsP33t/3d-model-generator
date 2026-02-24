import { Check, Download, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'

interface RenderPreviewProps {
  renderDataUri: string
  title?: string
  onAccept: () => void
  onDeny: () => void
  onDownload: () => void
}

export function RenderPreview({ renderDataUri, title = 'Review Render', onAccept, onDeny, onDownload }: RenderPreviewProps) {
  return (
    <Card className="w-full max-w-lg mx-auto">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={renderDataUri}
          alt="Image to convert"
          className="w-full rounded-md object-contain"
        />
      </CardContent>
      <CardFooter className="flex items-center justify-between gap-2">
        <div className="flex gap-2">
          <Button onClick={onAccept}>
            <Check className="mr-2 h-4 w-4" />
            Accept — Generate 3D
          </Button>
          <Button variant="outline" onClick={onDeny}>
            <X className="mr-2 h-4 w-4" />
            Deny
          </Button>
        </div>
        <Button variant="ghost" size="icon" onClick={onDownload} title="Download render">
          <Download className="h-4 w-4" />
        </Button>
      </CardFooter>
    </Card>
  )
}
