import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { Upload, FileImage, FileText, Trash2, Eye, Columns2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { format } from "date-fns";

interface AttachmentFile {
  id: string;
  file_name: string;
  file_path: string;
  exam_type: string;
  created_at: string;
}

interface Props {
  patientId: string;
  recordId?: string;
}

export default function RecordAttachments({ patientId, recordId }: Props) {
  const { user } = useAuth();
  const [files, setFiles] = useState<AttachmentFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [compareMode, setCompareMode] = useState(false);
  const [selectedForCompare, setSelectedForCompare] = useState<string[]>([]);

  useEffect(() => {
    if (user && patientId) fetchFiles();
  }, [user, patientId]);

  const fetchFiles = async () => {
    const { data } = await supabase
      .from("exam_files")
      .select("*")
      .eq("user_id", user!.id)
      .order("created_at", { ascending: false })
      .limit(50);
    setFiles((data as AttachmentFile[]) || []);
  };

  const handleUpload = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const selectedFiles = e.target.files;
      if (!selectedFiles || selectedFiles.length === 0) return;

      setUploading(true);
      const uploadedItems: AttachmentFile[] = [];

      for (const file of Array.from(selectedFiles)) {
        const ext = file.name.split(".").pop();
        const path = `${user!.id}/${patientId}/${crypto.randomUUID()}.${ext}`;

        const { error: uploadError } = await supabase.storage
          .from("health-files")
          .upload(path, file);

        if (uploadError) {
          toast({ title: `Erro ao enviar ${file.name}`, description: uploadError.message, variant: "destructive" });
          continue;
        }

        const isImage = file.type.startsWith("image/");
        const { data: inserted, error: insertError } = await supabase
          .from("exam_files")
          .insert({
            user_id: user!.id,
            file_path: path,
            file_name: file.name,
            exam_type: isImage ? "imaging" : "lab",
          })
          .select()
          .single();

        if (!insertError && inserted) {
          uploadedItems.push(inserted as AttachmentFile);
        }
      }

      if (uploadedItems.length > 0) {
        toast({ title: `${uploadedItems.length} arquivo(s) enviado(s)` });
        fetchFiles();
      }
      setUploading(false);
      e.target.value = "";
    },
    [user, patientId]
  );

  const handleDelete = async (file: AttachmentFile) => {
    await supabase.storage.from("health-files").remove([file.file_path]);
    await supabase.from("exam_files").delete().eq("id", file.id);
    toast({ title: "Arquivo removido" });
    fetchFiles();
  };

  const getSignedUrl = async (path: string) => {
    const { data } = await supabase.storage
      .from("health-files")
      .createSignedUrl(path, 300);
    return data?.signedUrl || "";
  };

  const handlePreview = async (file: AttachmentFile) => {
    const url = await getSignedUrl(file.file_path);
    if (url) setPreviewUrls([url]);
  };

  const toggleCompareSelect = async (file: AttachmentFile) => {
    if (selectedForCompare.includes(file.id)) {
      setSelectedForCompare((p) => p.filter((id) => id !== file.id));
    } else if (selectedForCompare.length < 2) {
      setSelectedForCompare((p) => [...p, file.id]);
    }
  };

  const openCompare = async () => {
    const urls: string[] = [];
    for (const id of selectedForCompare) {
      const file = files.find((f) => f.id === id);
      if (file) {
        const url = await getSignedUrl(file.file_path);
        if (url) urls.push(url);
      }
    }
    setPreviewUrls(urls);
  };

  const isImage = (name: string) => /\.(jpg|jpeg|png|gif|webp|bmp)$/i.test(name);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <FileImage className="h-4 w-4 text-primary" /> Anexos do Prontuário
        </h3>
        <div className="flex gap-2">
          {files.length >= 2 && (
            <Button
              size="sm"
              variant={compareMode ? "default" : "outline"}
              className="text-xs"
              onClick={() => {
                setCompareMode(!compareMode);
                setSelectedForCompare([]);
              }}
            >
              <Columns2 className="h-3.5 w-3.5 mr-1" /> Comparar
            </Button>
          )}
          <label>
            <input
              type="file"
              multiple
              accept="image/*,.pdf"
              className="hidden"
              onChange={handleUpload}
              disabled={uploading}
            />
            <Button size="sm" variant="outline" className="text-xs" asChild disabled={uploading}>
              <span>
                <Upload className="h-3.5 w-3.5 mr-1" />
                {uploading ? "Enviando..." : "Anexar"}
              </span>
            </Button>
          </label>
        </div>
      </div>

      {compareMode && selectedForCompare.length === 2 && (
        <Button size="sm" onClick={openCompare} className="text-xs">
          Abrir Comparação ({selectedForCompare.length}/2)
        </Button>
      )}

      {files.length === 0 ? (
        <div className="py-8 text-center text-sm text-muted-foreground border-2 border-dashed rounded-lg">
          <Upload className="h-8 w-8 mx-auto mb-2 text-muted-foreground/50" />
          Arraste arquivos ou clique em "Anexar"
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
          {files.map((file) => (
            <Card
              key={file.id}
              className={`relative group cursor-pointer transition-all ${
                compareMode && selectedForCompare.includes(file.id) ? "ring-2 ring-primary" : ""
              }`}
              onClick={() => (compareMode ? toggleCompareSelect(file) : handlePreview(file))}
            >
              <CardContent className="p-2">
                <div className="aspect-square bg-muted rounded flex items-center justify-center mb-1.5">
                  {isImage(file.file_name) ? (
                    <FileImage className="h-8 w-8 text-muted-foreground/50" />
                  ) : (
                    <FileText className="h-8 w-8 text-muted-foreground/50" />
                  )}
                </div>
                <p className="text-[10px] text-foreground truncate">{file.file_name}</p>
                <p className="text-[9px] text-muted-foreground">
                  {format(new Date(file.created_at), "dd/MM/yy")}
                </p>
                {!compareMode && (
                  <Button
                    size="icon"
                    variant="ghost"
                    className="absolute top-1 right-1 h-5 w-5 opacity-0 group-hover:opacity-100"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(file);
                    }}
                  >
                    <Trash2 className="h-3 w-3 text-destructive" />
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Preview / Compare Dialog */}
      <Dialog open={previewUrls.length > 0} onOpenChange={() => setPreviewUrls([])}>
        <DialogContent className={previewUrls.length > 1 ? "max-w-5xl" : "max-w-3xl"}>
          <DialogHeader>
            <DialogTitle>{previewUrls.length > 1 ? "Comparação" : "Visualização"}</DialogTitle>
          </DialogHeader>
          <div className={`grid gap-4 ${previewUrls.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}>
            {previewUrls.map((url, i) => (
              <div key={i} className="rounded-lg overflow-hidden border bg-muted">
                {url.match(/\.pdf/i) ? (
                  <iframe src={url} className="w-full h-[600px]" />
                ) : (
                  <img src={url} alt={`Preview ${i + 1}`} className="w-full h-auto object-contain max-h-[600px]" />
                )}
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
