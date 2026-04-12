import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Check, X, Eye, Loader2, Gamepad2 } from "lucide-react";

type CommunityGame = {
  id: string;
  creator_id: string;
  title: string;
  description: string;
  genre: string;
  emoji: string;
  prompt: string;
  html_code: string;
  status: string;
  admin_notes: string | null;
  plays: number;
  created_at: string;
};

export default function CommunityGamesTab() {
  const queryClient = useQueryClient();
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState<"pending" | "approved" | "rejected">("pending");

  const { data: games, isLoading } = useQuery({
    queryKey: ["admin-community-games", filter],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("community_games")
        .select("*")
        .eq("status", filter)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as CommunityGame[];
    },
  });

  const updateStatus = useMutation({
    mutationFn: async ({ id, status, adminNotes }: { id: string; status: string; adminNotes?: string }) => {
      const { error } = await supabase
        .from("community_games")
        .update({ status, admin_notes: adminNotes || "" })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-community-games"] });
      toast.success("Game updated");
    },
  });

  const previewGame = games?.find((g) => g.id === previewId);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Gamepad2 className="h-5 w-5 text-primary" />
        <h2 className="font-display text-lg tracking-wider text-foreground">COMMUNITY GAMES</h2>
      </div>

      <div className="flex gap-2">
        {(["pending", "approved", "rejected"] as const).map((s) => (
          <Button
            key={s}
            variant={filter === s ? "default" : "outline"}
            size="sm"
            onClick={() => setFilter(s)}
            className="font-display text-xs tracking-wider"
          >
            {s.toUpperCase()}
          </Button>
        ))}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : !games?.length ? (
        <p className="text-sm text-muted-foreground py-4">No {filter} games.</p>
      ) : (
        <div className="space-y-3">
          {games.map((game) => (
            <div key={game.id} className="rounded-lg border border-border/30 bg-muted/20 p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">{game.emoji}</span>
                  <div>
                    <h3 className="font-display text-sm tracking-wider text-foreground">{game.title}</h3>
                    <p className="text-xs text-muted-foreground">{game.genre} · {new Date(game.created_at).toLocaleDateString()}</p>
                  </div>
                </div>
                <Button variant="outline" size="sm" onClick={() => setPreviewId(previewId === game.id ? null : game.id)}>
                  <Eye className="h-3.5 w-3.5 mr-1" /> {previewId === game.id ? "HIDE" : "PREVIEW"}
                </Button>
              </div>

              <p className="text-xs text-muted-foreground"><strong>Prompt:</strong> {game.prompt}</p>
              {game.description && <p className="text-xs text-muted-foreground">{game.description}</p>}

              {previewId === game.id && (
                <div className="rounded-lg overflow-hidden border border-border/30" style={{ height: 400 }}>
                  <iframe
                    srcDoc={game.html_code}
                    sandbox="allow-scripts"
                    className="w-full h-full border-0"
                    title={`Preview: ${game.title}`}
                  />
                </div>
              )}

              {filter === "pending" && (
                <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                  <div className="flex-1">
                    <Textarea
                      placeholder="Admin notes (optional)"
                      value={notes[game.id] || ""}
                      onChange={(e) => setNotes((n) => ({ ...n, [game.id]: e.target.value }))}
                      rows={2}
                      className="bg-muted/50 text-xs"
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={() => updateStatus.mutate({ id: game.id, status: "approved", adminNotes: notes[game.id] })}
                      disabled={updateStatus.isPending}
                      className="font-display text-xs tracking-wider bg-neon-green/20 text-neon-green border border-neon-green/30 hover:bg-neon-green/30"
                      variant="outline"
                    >
                      <Check className="h-3.5 w-3.5 mr-1" /> APPROVE
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => updateStatus.mutate({ id: game.id, status: "rejected", adminNotes: notes[game.id] })}
                      disabled={updateStatus.isPending}
                      variant="outline"
                      className="font-display text-xs tracking-wider border-destructive/30 text-destructive hover:bg-destructive/10"
                    >
                      <X className="h-3.5 w-3.5 mr-1" /> REJECT
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
