import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Calculator, Baby, Heart, Scale } from "lucide-react";
import { differenceInDays, addDays, format } from "date-fns";
import { ptBR } from "date-fns/locale";

function BMICalculator() {
  const [weight, setWeight] = useState("");
  const [height, setHeight] = useState("");
  const bmi = weight && height ? (parseFloat(weight) / Math.pow(parseFloat(height) / 100, 2)) : null;
  const bmiCategory = bmi
    ? bmi < 18.5 ? "Abaixo do peso" : bmi < 25 ? "Normal" : bmi < 30 ? "Sobrepeso" : bmi < 35 ? "Obesidade I" : bmi < 40 ? "Obesidade II" : "Obesidade III"
    : "";
  const bmiColor = bmi
    ? bmi < 18.5 ? "text-blue-500" : bmi < 25 ? "text-emerald-500" : bmi < 30 ? "text-yellow-500" : "text-destructive"
    : "";

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label className="text-xs">Peso (kg)</Label>
          <Input type="number" placeholder="70" value={weight} onChange={e => setWeight(e.target.value)} />
        </div>
        <div>
          <Label className="text-xs">Altura (cm)</Label>
          <Input type="number" placeholder="170" value={height} onChange={e => setHeight(e.target.value)} />
        </div>
      </div>
      {bmi && (
        <div className="p-4 rounded-lg bg-muted text-center">
          <p className="text-3xl font-bold text-foreground">{bmi.toFixed(1)}</p>
          <p className={`text-sm font-semibold ${bmiColor}`}>{bmiCategory}</p>
        </div>
      )}
    </div>
  );
}

function GestationalCalculator() {
  const [lastPeriod, setLastPeriod] = useState("");
  const dum = lastPeriod ? new Date(lastPeriod) : null;
  const dpp = dum ? addDays(dum, 280) : null;
  const weeks = dum ? Math.floor(differenceInDays(new Date(), dum) / 7) : null;
  const days = dum ? differenceInDays(new Date(), dum) % 7 : null;

  return (
    <div className="space-y-4">
      <div>
        <Label className="text-xs">Data da Última Menstruação (DUM)</Label>
        <Input type="date" value={lastPeriod} onChange={e => setLastPeriod(e.target.value)} />
      </div>
      {dum && dpp && weeks !== null && (
        <div className="space-y-3">
          <div className="p-4 rounded-lg bg-muted text-center">
            <p className="text-sm text-muted-foreground">Idade Gestacional</p>
            <p className="text-2xl font-bold text-foreground">{weeks} semanas e {days} dias</p>
          </div>
          <div className="p-4 rounded-lg bg-primary/5 border border-primary/20 text-center">
            <p className="text-sm text-muted-foreground">Data Provável do Parto (DPP)</p>
            <p className="text-xl font-bold text-primary">{format(dpp, "dd/MM/yyyy", { locale: ptBR })}</p>
          </div>
        </div>
      )}
    </div>
  );
}

function CreatinineClearance() {
  const [age, setAge] = useState("");
  const [weight, setWeight] = useState("");
  const [creatinine, setCreatinine] = useState("");
  const [isFemale, setIsFemale] = useState(false);

  const cl = age && weight && creatinine && parseFloat(creatinine) > 0
    ? ((140 - parseFloat(age)) * parseFloat(weight)) / (72 * parseFloat(creatinine)) * (isFemale ? 0.85 : 1)
    : null;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <div>
          <Label className="text-xs">Idade</Label>
          <Input type="number" placeholder="55" value={age} onChange={e => setAge(e.target.value)} />
        </div>
        <div>
          <Label className="text-xs">Peso (kg)</Label>
          <Input type="number" placeholder="70" value={weight} onChange={e => setWeight(e.target.value)} />
        </div>
        <div>
          <Label className="text-xs">Creatinina (mg/dL)</Label>
          <Input type="number" step="0.1" placeholder="1.0" value={creatinine} onChange={e => setCreatinine(e.target.value)} />
        </div>
      </div>
      <div className="flex items-center gap-2">
        <input type="checkbox" checked={isFemale} onChange={e => setIsFemale(e.target.checked)} id="female" />
        <Label htmlFor="female" className="text-xs">Sexo feminino (×0.85)</Label>
      </div>
      {cl !== null && (
        <div className="p-4 rounded-lg bg-muted text-center">
          <p className="text-sm text-muted-foreground">Clearance de Creatinina (Cockcroft-Gault)</p>
          <p className="text-2xl font-bold text-foreground">{cl.toFixed(1)} mL/min</p>
          <Badge variant="outline" className="mt-1">
            {cl >= 90 ? "Normal" : cl >= 60 ? "Leve ↓" : cl >= 30 ? "Moderada ↓" : cl >= 15 ? "Severa ↓" : "Falência Renal"}
          </Badge>
        </div>
      )}
    </div>
  );
}

export default function ClinicalCalculators() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <Calculator className="h-6 w-6 text-primary" /> Calculadoras Clínicas
        </h1>
        <p className="text-sm text-muted-foreground">Ferramentas de apoio à decisão clínica</p>
      </div>

      <Tabs defaultValue="imc">
        <TabsList className="grid grid-cols-3 w-full max-w-md">
          <TabsTrigger value="imc" className="text-xs"><Scale className="h-3.5 w-3.5 mr-1" /> IMC</TabsTrigger>
          <TabsTrigger value="gestacional" className="text-xs"><Baby className="h-3.5 w-3.5 mr-1" /> Gestacional</TabsTrigger>
          <TabsTrigger value="clearance" className="text-xs"><Heart className="h-3.5 w-3.5 mr-1" /> Clearance</TabsTrigger>
        </TabsList>

        <TabsContent value="imc">
          <Card>
            <CardHeader><CardTitle className="text-sm">Índice de Massa Corporal</CardTitle></CardHeader>
            <CardContent><BMICalculator /></CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="gestacional">
          <Card>
            <CardHeader><CardTitle className="text-sm">DPP e Idade Gestacional</CardTitle></CardHeader>
            <CardContent><GestationalCalculator /></CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="clearance">
          <Card>
            <CardHeader><CardTitle className="text-sm">Clearance de Creatinina</CardTitle></CardHeader>
            <CardContent><CreatinineClearance /></CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
