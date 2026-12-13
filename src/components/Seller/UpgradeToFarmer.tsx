import { FC, useState } from "react";
import { Button, addToast } from "@heroui/react";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "@/lib/redux/store";
import { setUserDataRedux } from "@/lib/redux/slices/authSlice";
import { becomeFarmer } from "@/routes/api";
import { updateUserDataInRedux } from "@/helpers/functionalHelpers";

/** Lets a logged-in customer turn their own account into a farmer account. */
const UpgradeToFarmer: FC = () => {
  const dispatch = useDispatch();
  const user = useSelector((state: RootState) => state.auth.user);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const isFarmer = user?.access_panel === "seller";

  const handleUpgrade = async () => {
    setIsLoading(true);
    setError("");
    const res = await becomeFarmer();
    if (res.success) {
      dispatch(setUserDataRedux({ access_panel: "seller" }));
      addToast({ title: "You are now a farmer", color: "success" });
    } else {
      setError(res.message || "Something went wrong. Please try again.");
      // The account may already have been upgraded in another tab
      await updateUserDataInRedux();
    }
    setIsLoading(false);
  };

  if (isFarmer) {
    return (
      <div className="space-y-4">
        <p className="text-sm">
          Your account is a farmer account. Log in to the farmer dashboard with
          your usual email and password to create your farm.
        </p>
        <Button
          as="a"
          href={`${process.env.NEXT_PUBLIC_ADMIN_PANEL_URL}/seller`}
          target="_blank"
          rel="noopener noreferrer"
          color="success"
          className="font-semibold"
        >
          Go to Farmer Dashboard
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm">
        Start selling with the account you already use
        {user?.email ? ` (${user.email})` : ""}.
      </p>
      <ul className="text-sm list-disc pl-5 space-y-1">
        <li>Your login, orders, addresses and wallet stay the same.</li>
        <li>You can keep shopping as usual.</li>
        <li>You create your farm next, in the farmer dashboard.</li>
      </ul>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <Button
        color="success"
        onPress={handleUpgrade}
        isLoading={isLoading}
        className="font-semibold"
      >
        Become a Farmer
      </Button>
    </div>
  );
};

export default UpgradeToFarmer;
