import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Trash2 } from 'lucide-react'

/*
 * Dev-only reference page (route added in App.tsx only when
 * import.meta.env.DEV), mirroring the `Style` board in DESIGN.md.
 * Every shadcn component in one place, so we can check them against
 * the tokens before a story uses them. Sample copy comes from DESIGN.md.
 */
export function StylePage() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-10 p-6">
      <h1>Style (dev only)</h1>

      <section className="flex flex-col gap-3">
        <h2>Button</h2>
        <div className="flex flex-wrap items-center gap-3">
          <Button>Check writing</Button>
          <Button variant="secondary">Save entry</Button>
          <Button variant="destructive">Delete entry</Button>
          <Button variant="ghost" size="icon" aria-label="Delete entry">
            <Trash2 />
          </Button>
          <Button disabled>Disabled</Button>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2>Input + Label</h2>
        <Label htmlFor="style-email">Email</Label>
        <Input id="style-email" type="email" placeholder="you@example.com" />
        <Label htmlFor="style-invalid">Email (invalid)</Label>
        <Input id="style-invalid" aria-invalid defaultValue="not-an-email" />
      </section>

      <section className="flex flex-col gap-3">
        <h2>Badge</h2>
        <div className="flex flex-wrap gap-2">
          <Badge>Checked</Badge>
          <Badge variant="secondary">Not checked yet</Badge>
          <Badge variant="outline">Edited since check</Badge>
          <Badge variant="destructive">Too short to check</Badge>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2>Switch</h2>
        <div className="flex items-center gap-3">
          <Switch id="style-autosave" defaultChecked />
          <Label htmlFor="style-autosave">Autosave</Label>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2>Select</h2>
        <Label htmlFor="style-timezone">Timezone</Label>
        <Select defaultValue="Europe/Paris">
          <SelectTrigger id="style-timezone" className="w-64">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="Europe/Paris">Europe/Paris</SelectItem>
            <SelectItem value="America/Toronto">America/Toronto</SelectItem>
            <SelectItem value="Asia/Kolkata">Asia/Kolkata</SelectItem>
          </SelectContent>
        </Select>
      </section>

      <section className="flex flex-col gap-3">
        <h2>Popover (correction pop-up)</h2>
        <p className="font-serif text-lg">
          Hier, je suis allée au marché avec{' '}
          <Popover>
            <PopoverTrigger className="underline decoration-2 underline-offset-[5px]">
              ma amie
            </PopoverTrigger>
            <PopoverContent>
              <p className="text-sm font-bold">Grammar · Agreement</p>
              <p>
                ma amie → <strong>mon amie</strong>
              </p>
            </PopoverContent>
          </Popover>
          .
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2>Dialog</h2>
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="secondary" className="self-start">
              Open delete dialog
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete this entry?</DialogTitle>
              <DialogDescription>
                “Au marché” and its corrections will be removed. Words you saved
                to your vocab stay.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="secondary">Keep entry</Button>
              </DialogClose>
              <DialogClose asChild>
                <Button variant="destructive">Delete entry</Button>
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </section>
    </main>
  )
}
