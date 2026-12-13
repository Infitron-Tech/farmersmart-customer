import MyBreadcrumbs from "@/components/custom/MyBreadcrumbs";
import { useTranslation } from "react-i18next";
import PageHeader from "@/components/custom/PageHeader";
import { getSettings } from "@/routes/api";
import { isSSR } from "@/helpers/getters";
import { GetServerSideProps } from "next";
import { loadTranslations } from "../../../i18n";
import { useSettings } from "@/contexts/SettingsContext";
import SellerRegisterForm from "@/components/Seller/SellerRegisterForm";
import UpgradeToFarmer from "@/components/Seller/UpgradeToFarmer";
import { Card, CardBody } from "@heroui/react";
import { useSyncExternalStore } from "react";
import { useSelector } from "react-redux";
import { RootState } from "@/lib/redux/store";
import PageHead from "@/SEO/PageHead";
import EnhancedSellerMarketing from "@/components/Seller/EnhancedSellerMarketing";

export default function SellerRegistration() {
  const { t } = useTranslation();
  const { webSettings } = useSettings();
  const isLoggedIn = useSelector((state: RootState) => state.auth.isLoggedIn);
  // The login is only known in the browser, so the server always renders the form
  const isHydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  return (
    <div className="min-h-screen w-full">
      <div className="w-full flex flex-col items-start">
        <PageHead pageTitle={t("pages.sellerRegister.pageTitle")} />

        <MyBreadcrumbs
          breadcrumbs={[
            {
              href: "/seller-register",
              label: t("pages.sellerRegister.pageTitle"),
            },
          ]}
        />

        <PageHeader
          title={t("pages.sellerRegister.pageTitle")}
          subtitle={t("pages.sellerRegister.pageSubtitle")}
          highlightText={webSettings?.siteName || ""}
        />

        {/* Marketing content comes first */}
        {/* <SellerMarketingContent /> */}
        <EnhancedSellerMarketing />

        {isHydrated && isLoggedIn ? (
          <Card className="w-full" shadow="sm" id="seller-register">
            <CardBody className="p-6 md:p-8">
              <UpgradeToFarmer />
            </CardBody>
          </Card>
        ) : (
          <SellerRegisterForm />
        )}
      </div>
    </div>
  );
}

export const getServerSideProps: GetServerSideProps | undefined = isSSR()
  ? async (context) => {
      try {
        const settings = await getSettings();
        await loadTranslations(context);

        return {
          props: {
            initialSettings: settings.data,
          },
        };
      } catch (err) {
        console.error("Error in getServerSideProps:", err);
        return {
          props: {
            initialSettings: null,
            error:
              err instanceof Error
                ? err.message
                : "An error occurred during SSR",
          },
        };
      }
    }
  : undefined;
