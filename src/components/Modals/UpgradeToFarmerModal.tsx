import { FC, ReactNode } from "react";
import {
  Modal,
  ModalBody,
  ModalContent,
  ModalHeader,
  useDisclosure,
} from "@heroui/react";
import { useSelector } from "react-redux";
import { RootState } from "@/lib/redux/store";
import UpgradeToFarmer from "@/components/Seller/UpgradeToFarmer";

const UpgradeToFarmerModal: FC<{ trigger: ReactNode }> = ({ trigger }) => {
  const { isOpen, onOpen, onOpenChange } = useDisclosure();
  const isFarmer = useSelector(
    (state: RootState) => state.auth.user?.access_panel === "seller"
  );

  // Stays open right after upgrading, to show the link to the dashboard
  if (isFarmer && !isOpen) return null;

  return (
    <>
      <div onClick={onOpen}>{trigger}</div>
      <Modal isOpen={isOpen} onOpenChange={onOpenChange} backdrop="blur">
        <ModalContent>
          <ModalHeader>Become a Farmer</ModalHeader>
          <ModalBody className="pb-6">
            <UpgradeToFarmer />
          </ModalBody>
        </ModalContent>
      </Modal>
    </>
  );
};

export default UpgradeToFarmerModal;
