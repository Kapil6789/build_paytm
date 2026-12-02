import {Router} from "express"
import {signUpUser} from "../controller/userController.js"
import {signInUser} from "../controller/userController.js"
import {changePassword, updateUser} from "../controller/userController.js"
import {findUser, getCurrentUser, searchUsers, updatePhoneNumber} from "../controller/userController.js"
import {requireAuth} from "../middleware/auth.js"

const router = Router()

router.post("/signup",signUpUser)
router.post("/signin",signInUser)
router.put("/update",requireAuth,updateUser)
router.put("/change-password",requireAuth,changePassword)
router.put("/phone-number",requireAuth,updatePhoneNumber)
router.get("/me",requireAuth,getCurrentUser)
router.get("/search",requireAuth,searchUsers)
router.get("/",findUser)


export default router
