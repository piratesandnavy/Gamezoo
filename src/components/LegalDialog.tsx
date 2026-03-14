import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";

export default function LegalDialog() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button className="underline hover:text-primary transition-colors">Legal</button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle>Legal</DialogTitle>
        </DialogHeader>
        <Tabs defaultValue="terms">
          <TabsList className="w-full">
            <TabsTrigger value="terms" className="flex-1">Terms of Service</TabsTrigger>
            <TabsTrigger value="privacy" className="flex-1">Privacy Policy</TabsTrigger>
            <TabsTrigger value="refund" className="flex-1">Refund Policy</TabsTrigger>
          </TabsList>
          <ScrollArea className="h-[50vh] mt-4">
            <TabsContent value="terms" className="pr-4">
              <p className="text-sm text-muted-foreground">Terms of Service content coming soon.</p>
            </TabsContent>
            <TabsContent value="privacy" className="pr-4">
              <p className="text-sm text-muted-foreground">Privacy Policy content coming soon.</p>
            </TabsContent>
            <TabsContent value="refund" className="pr-4">
              <p className="text-sm text-muted-foreground">Refund Policy content coming soon.</p>
            </TabsContent>
          </ScrollArea>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
