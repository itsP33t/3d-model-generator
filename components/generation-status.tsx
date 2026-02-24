import { Loader2 } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'

interface GenerationStatusProps {
  message: string
}

export function GenerationStatus({ message }: GenerationStatusProps) {
  return (
    <Card className="w-full max-w-lg mx-auto">
      <CardContent className="flex flex-col items-center gap-4 py-16">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        <p className="text-sm font-medium">{message}</p>
        <p className="text-xs text-muted-foreground">This may take up to 2 minutes</p>
      </CardContent>
    </Card>
  )
}
