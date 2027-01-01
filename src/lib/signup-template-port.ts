import { supabase } from "@/integrations/supabase/client";
import { pendingSignupTemplate, SIGNUP_TEMPLATE_KEY, type SignupTemplatePort } from "@/lib/signup-template";

// Use the authenticated user's ordinary client. No service-role credentials or privileged RPC.
export const signupTemplatePort: SignupTemplatePort = {
  async currentAccount() {
    const { data: {user}, error } = await supabase.auth.getUser();
    if (error) throw error;
    return user;
  },
  async existingAppearance(userId) {
    const {data, error} = await supabase.from("appearance_settings")
      .select("user_id,theme").eq("user_id",userId).maybeSingle();
    if (error) throw error;
    return data;
  },
  async insertAppearance(row) {
    const {data, error} = await supabase.from("appearance_settings")
      .insert(row).select("user_id,theme").single();
    if (error) throw error;
    if (!data) throw Error("Could not confirm the saved starter palette.");
    return data;
  },
  async clearIntent(expectedUserId, expectedTemplate) {
    const {data:{user},error:authError} = await supabase.auth.getUser();
    if (authError) throw authError;
    if (!user || user.id !== expectedUserId || pendingSignupTemplate(user.user_metadata) !== expectedTemplate) {
      throw Error("The account or selection changed.");
    }
    const {data,error} = await supabase.auth.updateUser({data:{[SIGNUP_TEMPLATE_KEY]: null}});
    if (error) throw error;
    if (data.user?.id !== expectedUserId || pendingSignupTemplate(data.user?.user_metadata)) {
      throw Error("Could not confirm that the template choice was cleared.");
    }
  },
};
