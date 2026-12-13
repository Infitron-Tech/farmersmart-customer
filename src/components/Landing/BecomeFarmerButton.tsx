import { FC } from "react";
import dynamic from "next/dynamic";

const BecomeFarmer = dynamic(() => import("@/components/Seller/BecomeFarmer"), {
  ssr: false,
});

const BecomeFarmerButton: FC = () => (
  <li className="empty:hidden">
    <BecomeFarmer
      trigger={
        <button className="hover:text-green-400 transition-colors duration-300 text-sm cursor-pointer">
          Become a Farmer
        </button>
      }
    />
  </li>
);

export default BecomeFarmerButton;
