
import type { RequestHandler } from "express";
import { updateProfileSchema, userIdParamsSchema } from "./user.schema.js";
import { usersService } from "./users.service.js";

export const updateProfile: RequestHandler = async (req, res) => {
  const data = updateProfileSchema.parse(req.body);

  const userId = res.locals.userId as string;

  const user = await usersService.updateProfile(
    userId,
    data
  );

  res.status(200).json({
    success: true,
    data: { user }
  });
};


export const getpublicprofile: RequestHandler =async(req,res)=>{

    const {userId} =userIdParamsSchema.parse(req.params);
    const user = await usersService.getpublicprofile(userId);

    res.status(200).json({
        success: true,
        data:{ user }
    })
}
