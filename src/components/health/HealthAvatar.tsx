import { useState, useRef } from "react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { X } from "lucide-react";

export interface BodyRegion {
  region_id: string;
  status: "normal" | "attention" | "alert";
  summary: string;
  related_findings?: string[];
}

interface HealthAvatarProps {
  regions: BodyRegion[];
  className?: string;
}

const regionColors = {
  normal: { fill: "hsl(var(--primary) / 0.25)", stroke: "hsl(var(--primary))" },
  attention: { fill: "hsl(45 93% 47% / 0.35)", stroke: "hsl(45 93% 47%)" },
  alert: { fill: "hsl(var(--destructive) / 0.35)", stroke: "hsl(var(--destructive))" },
};

const statusLabels: Record<string, string> = {
  normal: "Normal",
  attention: "Atenção",
  alert: "Alerta",
};

const statusBadgeClass: Record<string, string> = {
  normal: "bg-primary/20 text-primary border-primary/30",
  attention: "bg-yellow-500/20 text-yellow-700 dark:text-yellow-400 border-yellow-500/30",
  alert: "bg-destructive/20 text-destructive border-destructive/30",
};

const regionLabels: Record<string, string> = {
  head: "Cabeça",
  chest: "Tórax",
  abdomen: "Abdômen",
  left_arm: "Braço Esquerdo",
  right_arm: "Braço Direito",
  left_leg: "Perna Esquerda",
  right_leg: "Perna Direita",
  back: "Costas",
  pelvis: "Pelve",
};

interface RegionPathProps {
  regionId: string;
  d: string;
  region?: BodyRegion;
  transform?: string;
  onClick: (regionId: string, e: React.MouseEvent<SVGPathElement>) => void;
  isSelected: boolean;
}

function RegionPath({ regionId, d, region, transform, onClick, isSelected }: RegionPathProps) {
  const status = region?.status || "normal";
  const colors = regionColors[status];

  return (
    <path
      d={d}
      transform={transform}
      fill={colors.fill}
      stroke={isSelected ? "hsl(var(--foreground))" : colors.stroke}
      strokeWidth={isSelected ? "3" : "2"}
      className="cursor-pointer transition-all duration-200 hover:opacity-80"
      style={{
        filter: status === "alert"
          ? "drop-shadow(0 0 6px hsl(var(--destructive) / 0.5))"
          : status === "attention"
          ? "drop-shadow(0 0 4px hsl(45 93% 47% / 0.4))"
          : "none",
      }}
      onClick={(e) => onClick(regionId, e)}
    />
  );
}

export default function HealthAvatar({ regions, className }: HealthAvatarProps) {
  const [selectedRegion, setSelectedRegion] = useState<string | null>(null);
  const [popoverPos, setPopoverPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);

  const getRegion = (id: string) => regions.find((r) => r.region_id === id);

  const handleClick = (regionId: string, e: React.MouseEvent<SVGPathElement>) => {
    if (selectedRegion === regionId) {
      setSelectedRegion(null);
      return;
    }
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    setPopoverPos({ x, y });
    setSelectedRegion(regionId);
  };

  const selected = selectedRegion ? getRegion(selectedRegion) : null;
  const selectedStatus = selected?.status || "normal";

  return (
    <div ref={containerRef} className={cn("relative flex justify-center", className)}>
      <svg viewBox="0 0 200 440" width="200" height="440" className="select-none">
        {/* Head */}
        <RegionPath regionId="head" d="M85 10 Q85 0 100 0 Q115 0 115 10 L118 35 Q118 55 100 58 Q82 55 82 35 Z" region={getRegion("head")} onClick={handleClick} isSelected={selectedRegion === "head"} />
        {/* Neck */}
        <rect x="93" y="58" width="14" height="14" rx="3" fill="hsl(var(--muted))" stroke="hsl(var(--border))" strokeWidth="1" />
        {/* Chest */}
        <RegionPath regionId="chest" d="M60 72 Q58 72 56 78 L48 120 Q47 130 55 132 L90 138 Q100 139 110 138 L145 132 Q153 130 152 120 L144 78 Q142 72 140 72 Z" region={getRegion("chest")} onClick={handleClick} isSelected={selectedRegion === "chest"} />
        {/* Abdomen */}
        <RegionPath regionId="abdomen" d="M55 132 L52 180 Q51 195 60 200 L90 208 Q100 210 110 208 L140 200 Q149 195 148 180 L145 132 L110 138 Q100 139 90 138 Z" region={getRegion("abdomen")} onClick={handleClick} isSelected={selectedRegion === "abdomen"} />
        {/* Pelvis */}
        <RegionPath regionId="pelvis" d="M60 200 L56 230 Q55 240 65 242 L90 246 Q100 247 110 246 L135 242 Q145 240 144 230 L140 200 L110 208 Q100 210 90 208 Z" region={getRegion("pelvis")} onClick={handleClick} isSelected={selectedRegion === "pelvis"} />
        {/* Right Arm */}
        <RegionPath regionId="right_arm" d="M56 78 L38 82 Q30 84 26 96 L16 160 Q12 175 18 180 L26 182 Q32 178 34 168 L44 120 L48 120 L55 132 L52 100 Z" region={getRegion("right_arm")} onClick={handleClick} isSelected={selectedRegion === "right_arm"} />
        {/* Left Arm */}
        <RegionPath regionId="left_arm" d="M144 78 L162 82 Q170 84 174 96 L184 160 Q188 175 182 180 L174 182 Q168 178 166 168 L156 120 L152 120 L145 132 L148 100 Z" region={getRegion("left_arm")} onClick={handleClick} isSelected={selectedRegion === "left_arm"} />
        {/* Right Leg */}
        <RegionPath regionId="right_leg" d="M65 242 L62 310 Q60 340 58 370 L54 410 Q53 425 60 428 L72 430 Q78 428 76 415 L80 370 Q82 340 84 310 L90 246 Z" region={getRegion("right_leg")} onClick={handleClick} isSelected={selectedRegion === "right_leg"} />
        {/* Left Leg */}
        <RegionPath regionId="left_leg" d="M135 242 L138 310 Q140 340 142 370 L146 410 Q147 425 140 428 L128 430 Q122 428 124 415 L120 370 Q118 340 116 310 L110 246 Z" region={getRegion("left_leg")} onClick={handleClick} isSelected={selectedRegion === "left_leg"} />
      </svg>

      {/* Popover rendered outside SVG */}
      {selectedRegion && selected && (
        <div
          className="absolute z-50 w-72 rounded-lg border border-border bg-popover p-4 shadow-lg animate-in fade-in-0 zoom-in-95"
          style={{
            left: `${Math.min(popoverPos.x + 12, (containerRef.current?.clientWidth || 300) - 290)}px`,
            top: `${popoverPos.y - 20}px`,
          }}
        >
          <button
            onClick={() => setSelectedRegion(null)}
            className="absolute top-2 right-2 text-muted-foreground hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
          </button>
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <h4 className="font-semibold text-sm text-foreground">
                {regionLabels[selectedRegion] || selectedRegion}
              </h4>
              <Badge variant="outline" className={cn("text-[10px]", statusBadgeClass[selectedStatus])}>
                {statusLabels[selectedStatus]}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">{selected.summary}</p>
            {selected.related_findings && selected.related_findings.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-medium text-foreground">Achados:</p>
                {selected.related_findings.map((f, i) => (
                  <p key={i} className="text-xs text-muted-foreground">• {f}</p>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
