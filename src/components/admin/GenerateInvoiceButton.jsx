import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQueryClient } from "@tanstack/react-query";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { FileDown, ExternalLink } from "lucide-react";
import { openPdfFromBase64 } from "@/utils/openPdfFromBase64";

export default function GenerateInvoiceButton({ inquiry }) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState(null);
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().split('T')[0]);
  const queryClient = useQueryClient();

  const handleGenerate = async () => {
    try {
      const currentUser = await base44.auth.me();
      if (currentUser?.role === 'admin') {
        window.location.assign('/Facturas?trabajo=' + encodeURIComponent(inquiry.id) + '&fecha=' + encodeURIComponent(invoiceDate));
        return;
      }
    } catch {
      setError('No se pudo verificar tu acceso. Volvé a iniciar sesión.');
      return;
    }
    setIsGenerating(true);
    setError(null);
    const previewWindow = window.open('', '_blank');

    if (previewWindow) {
      previewWindow.document.write('<html><body style="font-family: sans-serif; padding: 24px;">Generando factura...</body></html>');
      previewWindow.document.close();
    }
    
    try {
      const response = await base44.functions.invoke('generateInvoice', {
        inquiryId: inquiry.id,
        invoiceDate: invoiceDate
      });

      if (response.data.success) {
        await queryClient.invalidateQueries({ queryKey: ['clientInquiries'] });
        await queryClient.invalidateQueries({ queryKey: ['inquiry', inquiry.id] });

        if (response.data.pdf_base64) {
          openPdfFromBase64(response.data.pdf_base64, response.data.filename, previewWindow);
        } else if (response.data.pdf_url) {
          if (previewWindow && !previewWindow.closed) {
            previewWindow.location.href = response.data.pdf_url;
          } else {
            window.open(response.data.pdf_url, '_blank');
          }
        } else {
          if (previewWindow && !previewWindow.closed) previewWindow.close();
          setError('No se pudo abrir la factura generada');
        }
      } else {
        if (previewWindow && !previewWindow.closed) previewWindow.close();
        setError(response.data?.details || response.data?.error || 'Error al generar factura');
      }
    } catch (err) {
      if (previewWindow && !previewWindow.closed) previewWindow.close();
      const errorMessage = err?.response?.data?.details || err?.response?.data?.error || err.message;
      setError('Error al generar factura: ' + errorMessage);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-3">
      <div>
        <Label className="text-sm font-medium text-proman-navy">Fecha de Factura</Label>
        <Input 
          type="date" 
          value={invoiceDate}
          onChange={(e) => setInvoiceDate(e.target.value)}
          className="mt-1"
        />
      </div>
      <Button 
        type="button"
        onClick={handleGenerate}
        disabled={isGenerating}
        className="w-full bg-proman-yellow text-proman-navy hover:opacity-90"
      >
        <FileDown className="w-4 h-4 mr-2" />
        {isGenerating ? 'Generando Factura...' : 'Generar Factura con IVA'}
      </Button>
      {error && (
        <p className="text-xs text-red-600 mt-1">{error}</p>
      )}
      {inquiry.quote_pdf_url && (
        <a href={inquiry.quote_pdf_url} target="_blank" rel="noopener noreferrer" className="block mt-2">
          <Button type="button" variant="outline" size="sm" className="w-full text-xs">
            <ExternalLink className="w-3 h-3 mr-1" />
            Ver Último PDF Generado
          </Button>
        </a>
      )}
    </div>
  );
}