import React from "react";
import { Html, Body, Container, Heading, Text, Button, Hr } from "@react-email/components";

const mainStyle = {
  backgroundColor: "#f6f9fc",
  fontFamily: '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif',
};

const containerStyle = {
  backgroundColor: "#ffffff",
  border: "1px solid #e4ebf1",
  borderRadius: "16px",
  padding: "40px",
  margin: "40px auto",
  maxWidth: "560px",
  boxShadow: "0 4px 12px rgba(0, 0, 0, 0.05)",
};

const headingStyle = {
  fontSize: "20px",
  fontWeight: "bold",
  color: "#0f172a",
  marginBottom: "16px",
};

const textStyle = {
  fontSize: "14px",
  color: "#334155",
  lineHeight: "24px",
  marginBottom: "24px",
};

const buttonStyle = {
  backgroundColor: "#10b981",
  borderRadius: "8px",
  color: "#ffffff",
  fontSize: "14px",
  fontWeight: "bold",
  textDecoration: "none",
  textAlign: "center" as const,
  display: "block",
  padding: "12px 24px",
  marginBottom: "24px",
};

const hrStyle = {
  borderColor: "#e2e8f0",
  margin: "24px 0",
};

const footerStyle = {
  fontSize: "11px",
  color: "#94a3b8",
  textAlign: "center" as const,
};

interface TransactionMailProps {
  userName: string;
  title: string;
  message: string;
  actionUrl?: string;
  actionLabel?: string;
}

export function TransactionMail({
  userName,
  title,
  message,
  actionUrl,
  actionLabel = "Acessar Portal",
}: TransactionMailProps) {
  return (
    <Html>
      <Body style={mainStyle}>
        <Container style={containerStyle}>
          <Heading style={headingStyle}>{title}</Heading>
          <Text style={textStyle}>Olá, **{userName}**,</Text>
          <Text style={textStyle}>{message}</Text>
          
          {actionUrl && (
            <Button href={actionUrl} style={buttonStyle}>
              {actionLabel}
            </Button>
          )}

          <Hr style={hrStyle} />
          
          <Text style={footerStyle}>
            Este é um e-mail transacional automático enviado pelo Portal APTRADE Importação S.A.
            Por favor, não responda a este e-mail.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
