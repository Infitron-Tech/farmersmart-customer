import { FC, ReactNode } from "react";
import { useSelector } from "react-redux";
import { RootState } from "@/lib/redux/store";
import SellerRegisterModal from "@/components/Modals/SellerRegisterModal";
import UpgradeToFarmerModal from "@/components/Modals/UpgradeToFarmerModal";

/** Visitors get the farmer signup form, customers can upgrade, farmers see nothing. */
const BecomeFarmer: FC<{ trigger: ReactNode }> = ({ trigger }) => {
  const isLoggedIn = useSelector((state: RootState) => state.auth.isLoggedIn);

  return isLoggedIn ? (
    <UpgradeToFarmerModal trigger={trigger} />
  ) : (
    <SellerRegisterModal trigger={trigger} />
  );
};

export default BecomeFarmer;
