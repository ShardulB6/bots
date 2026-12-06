import type { StaticScreenProps } from "@react-navigation/native";
import { AddProjectScreen } from "./AddProjectScreen";

type AddProjectSourceRouteParams = {
  readonly environmentId?: string | string[];
};

export function AddProjectSourceRoute({
  route,
}: StaticScreenProps<AddProjectSourceRouteParams | undefined>) {
  return <AddProjectScreen {...(route.params ?? {})} />;
}
