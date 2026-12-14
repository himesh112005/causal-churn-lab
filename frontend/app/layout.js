import "./globals.css";

export const metadata = {
  title: "Customer Churn Causal & What-If Simulator",
  description: "Actionable churn prediction and counterfactual retention simulator",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
