import { Card, CardContent } from "@/components/ui/card";
import { HeartPulse } from "lucide-react";

export default function Pricing() {
  return (
    <div className="flex items-center justify-center py-20">
      <Card className="max-w-md w-full">
        <CardContent className="py-12 text-center">
          <HeartPulse className="h-10 w-10 text-primary mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-foreground mb-2">Planos</h1>
          <p className="text-muted-foreground">
            Estamos reformulando nossos planos. Em breve teremos novidades!
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
