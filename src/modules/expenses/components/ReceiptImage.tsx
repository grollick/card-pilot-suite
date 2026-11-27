import { useQuery } from "@tanstack/react-query";
import { Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { receiptPath, RECEIPT_LINK_SECONDS } from "@/lib/receiptStorage";
import { useAuth } from "@/contexts/AuthContext";

export default function ReceiptImage({ value }: { value: string }) {
  const { user } = useAuth();
  const path = receiptPath(value);
  const { data: url, isFetching, refetch } = useQuery({
    queryKey: ["receipt-link", user?.id, path],
    enabled: !!user && !!path,
    staleTime: 50 * 60 * 1000,
    gcTime: 55 * 60 * 1000,
    refetchInterval: 50 * 60 * 1000,
    queryFn: async () => {
      if (!path) throw new Error("Invalid receipt path");
      const { data, error } = await supabase.storage.from("receipts").createSignedUrl(path, RECEIPT_LINK_SECONDS);
      if (error) throw error;
      return data.signedUrl;
    },
  });

  if (!url) return (
    <Button variant="ghost" size="icon" className="h-10 w-10 shrink-0" aria-label="Retry receipt" disabled={isFetching || !path} onClick={() => refetch()}>
      <Receipt className="h-5 w-5 text-muted-foreground" />
    </Button>
  );

  return (
    <a href={url} target="_blank" rel="noreferrer" aria-label="Open receipt" className="shrink-0">
      <img src={url} alt="Receipt" className="h-10 w-10 rounded-md object-cover border border-border" />
    </a>
  );
}