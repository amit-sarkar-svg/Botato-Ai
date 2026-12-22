
const getCurrentUser = async (req, res) => {
    try {
        return res.status(200).json({ user: req.user });

    } catch (error) {
        res.status(500).json({ message: "Error occurred while fetching current user", error });
    }
};

export default getCurrentUser;