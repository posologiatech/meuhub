import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { usePatient } from "@/contexts/PatientContext";
import { BarChart3, Bed, Building, Users, TrendingUp, Clock } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";

export default function HospitalDashboard() {
  const isOrgUser = false;
  const userOrg: any = null;
  const [units, setUnits] = useState<any[]>([]);
  const [beds, setBeds] = useState<any[]>([]);
  const [admissions, setAdmissions] = useState<any[]>([]);

  useEffect(() => {
    if (isOrgUser && userOrg) fetchData();
  }, [isOrgUser, userOrg]);

  const fetchData = async () => {
    const [unitsRes, bedsRes, admRes] = await Promise.all([
      supabase.from("hospital_units").select("*").eq("org_id", userOrg!.id),
      supabase.from("beds").select("*, hospital_units!inner(org_id)").eq("hospital_units.org_id", userOrg!.id),
      supabase.from("admissions").select("*, hospital_units!inner(org_id, name)").eq("hospital_units.org_id", userOrg!.id),
    ]);
    setUnits(unitsRes.data || []);
    setBeds(bedsRes.data || []);
    setAdmissions(admRes.data || []);
  };

  if (!isOrgUser) {
    return <Card><CardContent className="py-12 text-center text-muted-foreground">Disponível apenas para organizações Enterprise.</CardContent></Card>;
  }

  const totalBeds = beds.length;
  const occupied = beds.filter(b => b.status === "occupied").length;
  const available = beds.filter(b => b.status === "available").length;
  const maintenance = beds.filter(b => b.status === "maintenance").length;
  const occupancyRate = totalBeds > 0 ? Math.round((occupied / totalBeds) * 100) : 0;
  const activeAdmissions = admissions.filter(a => a.status === "active").length;

  const pieData = [
    { name: "Ocupados", value: occupied, color: "hsl(var(--destructive))" },
    { name: "Disponíveis", value: available, color: "hsl(var(--primary))" },
    { name: "Manutenção", value: maintenance, color: "hsl(var(--muted-foreground))" },
  ].filter(d => d.value > 0);

  const unitData = units.map(u => {
    const unitBeds = beds.filter(b => b.unit_id === u.id);
    const unitOccupied = unitBeds.filter(b => b.status === "occupied").length;
    return { name: u.name, total: unitBeds.length, occupied: unitOccupied, rate: unitBeds.length > 0 ? Math.round((unitOccupied / unitBeds.length) * 100) : 0 };
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <BarChart3 className="h-6 w-6 text-primary" /> Indicadores Hospitalares
        </h1>
        <p className="text-sm text-muted-foreground">Visão geral da operação hospitalar</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card><CardContent className="py-4 text-center">
          <Building className="h-5 w-5 mx-auto mb-1 text-primary" />
          <p className="text-2xl font-bold">{units.length}</p>
          <p className="text-xs text-muted-foreground">Unidades</p>
        </CardContent></Card>
        <Card><CardContent className="py-4 text-center">
          <Bed className="h-5 w-5 mx-auto mb-1 text-primary" />
          <p className="text-2xl font-bold">{totalBeds}</p>
          <p className="text-xs text-muted-foreground">Total de Leitos</p>
        </CardContent></Card>
        <Card><CardContent className="py-4 text-center">
          <TrendingUp className="h-5 w-5 mx-auto mb-1 text-primary" />
          <p className="text-2xl font-bold">{occupancyRate}%</p>
          <p className="text-xs text-muted-foreground">Taxa de Ocupação</p>
        </CardContent></Card>
        <Card><CardContent className="py-4 text-center">
          <Users className="h-5 w-5 mx-auto mb-1 text-primary" />
          <p className="text-2xl font-bold">{activeAdmissions}</p>
          <p className="text-xs text-muted-foreground">Internações Ativas</p>
        </CardContent></Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle className="text-sm">Distribuição de Leitos</CardTitle></CardHeader>
          <CardContent>
            {pieData.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" innerRadius={60} outerRadius={90} paddingAngle={5} dataKey="value" label={({ name, value }) => `${name}: ${value}`}>
                    {pieData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-center text-muted-foreground py-8">Nenhum leito cadastrado</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-sm">Ocupação por Unidade</CardTitle></CardHeader>
          <CardContent>
            {unitData.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={unitData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="total" fill="hsl(var(--muted-foreground))" name="Total" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="occupied" fill="hsl(var(--primary))" name="Ocupados" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-center text-muted-foreground py-8">Nenhuma unidade cadastrada</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
